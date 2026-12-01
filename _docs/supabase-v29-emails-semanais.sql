-- Café, Graça & Fralda · banco v29: e-mails semanais para a comunidade (toda quarta, 20h30), com descadastro.
-- Só guarda a programação, as preferências e quem recebe. O ENVIO é feito pela função "enviar-semanal" (ver _docs/EMAIL-SEMANAL.md).
-- Rode DEPOIS do v28, uma vez. Pode rodar de novo sem problema. Não apaga dados.

-- =============== 1. Quem quer receber ===============
create table if not exists public.email_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  receber boolean not null default true,
  token uuid not null default gen_random_uuid() unique,
  atualizado_em timestamptz not null default now()
);
alter table public.email_prefs enable row level security;
revoke all on public.email_prefs from anon, authenticated;   -- só pelas funções abaixo

-- =============== 2. Programação dos envios ===============
create table if not exists public.email_envios (
  id uuid primary key default gen_random_uuid(),
  quando timestamptz not null,
  assunto text not null check (char_length(assunto) between 3 and 150),
  titulo text not null check (char_length(titulo) between 3 and 150),
  texto text not null check (char_length(texto) between 3 and 3000),
  versiculo text check (versiculo is null or char_length(versiculo) <= 500),
  referencia text check (referencia is null or char_length(referencia) <= 60),
  botao text not null default 'Ler o livro na comunidade' check (char_length(botao) between 2 and 60),
  link text not null check (link ~ '^https://[^[:space:]]+$' and char_length(link) <= 400),
  status text not null default 'programado' check (status in ('programado', 'enviando', 'enviado', 'perdido', 'falhou', 'pausado')),
  enviado_em timestamptz,
  total integer,
  erros integer,
  criado_em timestamptz not null default now()
);
create index if not exists email_envios_quando_i on public.email_envios (status, quando);
alter table public.email_envios enable row level security;
drop policy if exists "email_envios: administracao" on public.email_envios;
create policy "email_envios: administracao" on public.email_envios for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
revoke all on public.email_envios from anon, authenticated;
grant select, insert, delete on public.email_envios to authenticated;
grant update (quando, assunto, titulo, texto, versiculo, referencia, botao, link, status) on public.email_envios to authenticated;

-- =============== 3. Preferência de cada pessoa ===============
create or replace function public.emails_estado()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select receber from public.email_prefs where user_id = auth.uid()), true);
$$;
create or replace function public.emails_definir(p_receber boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  insert into public.email_prefs (user_id, receber) values (auth.uid(), coalesce(p_receber, true))
  on conflict (user_id) do update set receber = excluded.receber, atualizado_em = now();
end $$;
-- Descadastro pelo link do e-mail (funciona sem entrar no site)
create or replace function public.emails_sair(p_token uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.email_prefs set receber = false, atualizado_em = now() where token = p_token;
  return found;
end $$;
create or replace function public.emails_voltar(p_token uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.email_prefs set receber = true, atualizado_em = now() where token = p_token;
  return found;
end $$;

-- =============== 4. Funções do envio (só a função de envio, com a chave de serviço, usa) ===============
-- Quem recebe: todo mundo com e-mail confirmado que não pediu para sair.
create or replace function public.emails_destinatarios()
returns table (user_id uuid, email text, nome text, token uuid) language plpgsql security definer set search_path = public as $$
begin
  insert into public.email_prefs (user_id) select u.id from auth.users u where not exists (select 1 from public.email_prefs p where p.user_id = u.id);
  return query
    select u.id, u.email::text, coalesce(nullif(pf.apelido, ''), nullif(pf.nome, ''), '')::text, p.token
    from auth.users u
    join public.email_prefs p on p.user_id = u.id
    left join public.perfis pf on pf.user_id = u.id
    where p.receber and u.email is not null and u.email <> '' and u.email_confirmed_at is not null;
end $$;
-- Pega o próximo envio na hora (e só se ainda estiver dentro de 12 horas do horário; atrasados viram "perdido", nunca saem de uma vez)
create or replace function public.emails_reivindicar()
returns setof public.email_envios language plpgsql security definer set search_path = public as $$
begin
  update public.email_envios set status = 'perdido' where status = 'programado' and quando <= now() - interval '12 hours';
  return query
    update public.email_envios set status = 'enviando'
    where id = (select id from public.email_envios where status = 'programado' and quando <= now() order by quando limit 1 for update skip locked)
    returning *;
end $$;
create or replace function public.emails_concluir(p_id uuid, p_total integer, p_erros integer, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.email_envios set status = case when p_status in ('enviado', 'falhou') then p_status else 'falhou' end, enviado_em = now(), total = p_total, erros = p_erros where id = p_id;
end $$;

revoke all on function public.emails_estado(), public.emails_definir(boolean), public.emails_sair(uuid), public.emails_voltar(uuid),
  public.emails_destinatarios(), public.emails_reivindicar(), public.emails_concluir(uuid, integer, integer, text) from public, anon, authenticated;
grant execute on function public.emails_estado(), public.emails_definir(boolean) to authenticated;
grant execute on function public.emails_sair(uuid), public.emails_voltar(uuid) to anon, authenticated;
grant execute on function public.emails_destinatarios(), public.emails_reivindicar(), public.emails_concluir(uuid, integer, integer, text) to service_role;

-- =============== 5. Programação: 13 quartas-feiras, 20h30 (horário de Brasília), de 9/12/2026 a 3/3/2027 ===============
-- Os textos podem ser editados em Painel > E-mails antes de cada envio. O botão leva ao livro em A Casa.
insert into public.email_envios (quando, assunto, titulo, texto, versiculo, referencia, link)
select v.q::timestamptz, v.a, v.t, v.x, v.vs, v.rf, 'https://cafegracaefralda.com.br/#inicio'
from (values
  ('2026-12-09 20:30:00-03', 'O livro já está na mesa ☕', 'Tem um livro esperando por você', 'Preparamos um espaço para as famílias que querem conversar sobre fé no meio da rotina real: fralda, pressa e cansaço. O livro completo está na comunidade, sem custo e sem pressa.', 'Estas palavras que hoje lhe ordeno estarão no seu coração. Ensine-as com persistência a seus filhos.', 'Deuteronômio 6:6-7 (NVI)'),
  ('2026-12-16 20:30:00-03', 'Quarta-feira é dia de café ☕', 'Um pedaço por semana já muda a casa', 'Não precisa ler tudo hoje. Pegue um café, abra o livro e leia só um trecho. Depois conte pra gente, na comunidade, o que ficou no coração.', 'Se o Senhor não edificar a casa, em vão trabalham os construtores.', 'Salmos 127:1 (NVI)'),
  ('2026-12-23 20:30:00-03', 'Antes do Natal, um minuto pra sua casa', 'Que a casa seja um lugar de paz', 'Nesta semana de correria, reserve alguns minutos para a sua família. O livro continua à sua espera na comunidade, no seu ritmo.', 'Mas eu e a minha família serviremos ao Senhor.', 'Josué 24:15 (NVI)'),
  ('2026-12-30 20:30:00-03', 'Fim de ano: respire e recomece', 'O ano termina. A graça continua.', 'Que tal fechar o ano com uma conversa boa em família? Abra o livro e leia junto com quem você ama.', 'Graças ao grande amor do Senhor é que não somos consumidos, pois as suas misericórdias são inesgotáveis. Renovam-se cada manhã.', 'Lamentações 3:22-23 (NVI)'),
  ('2027-01-06 20:30:00-03', 'Começar o ano com o pé direito (e o café quente)', 'Um ano novo para a sua família', 'Janeiro é bom para recomeçar devagar. Leia um trecho do livro e converse com a sua casa sobre o que vocês querem cultivar neste ano.', 'Instrua a criança segundo os objetivos que Deus tem para ela, e mesmo depois de adulta não se desviará deles.', 'Provérbios 22:6 (NVI)'),
  ('2027-01-13 20:30:00-03', 'Quarta-feira: sua pausa na mesa', 'Cansou? Senta aqui.', 'Criar filhos cansa, e tudo bem sentir isso. Venha tomar um café com a gente e ler um pedacinho do livro.', 'Venham a mim, todos os que estão cansados e sobrecarregados, e eu darei descanso a vocês.', 'Mateus 11:28 (NVI)'),
  ('2027-01-20 20:30:00-03', 'O amor mora nas coisas pequenas', 'Paciência também se aprende em casa', 'Quem convive sabe: o amor aparece nas pequenas escolhas do dia. O livro está na comunidade para acompanhar você.', 'O amor é paciente, o amor é bondoso.', '1 Coríntios 13:4 (NVI)'),
  ('2027-01-27 20:30:00-03', 'Seu café, o livro e dez minutos', 'Dez minutos já valem', 'Se hoje o dia foi puxado, leia só uma página. Um passo pequeno todo dia leva longe.', 'E não nos cansemos de fazer o bem, pois no tempo próprio colheremos, se não desanimarmos.', 'Gálatas 6:9 (NVI)'),
  ('2027-02-03 20:30:00-03', 'Pais, vocês não estão sozinhos', 'Ninguém cria filho sozinho', 'A comunidade existe para isso: ninguém precisa dar conta de tudo sozinho. Leia o livro e venha conversar na mesa.', 'Pais, não irritem seus filhos; antes, criem-nos segundo a instrução e o conselho do Senhor.', 'Efésios 6:4 (NVI)'),
  ('2027-02-10 20:30:00-03', 'Quarta-feira de graça ☕', 'Deixe as crianças virem', 'Fé em casa começa com acolher. O livro está aí para você ler no seu tempo, e a comunidade para conversar.', 'Deixem vir a mim as crianças e não as impeçam, pois o Reino dos céus pertence aos que são semelhantes a elas.', 'Mateus 19:14 (NVI)'),
  ('2027-02-17 20:30:00-03', 'Já leu um trecho esta semana?', 'Que bom conviver em união', 'Compartilhe o livro com quem está na mesma fase que você: um amigo, um vizinho, um familiar.', 'Como é bom e agradável quando os irmãos convivem em união!', 'Salmos 133:1 (NVI)'),
  ('2027-02-24 20:30:00-03', 'Continue, mesmo devagar', 'Alegria na esperança, paciência no caminho', 'Falta pouco para fecharmos este ciclo. Retome de onde parou e conte pra gente como a sua casa está.', 'Alegrem-se na esperança, sejam pacientes na tribulação, perseverem na oração.', 'Romanos 12:12 (NVI)'),
  ('2027-03-03 20:30:00-03', 'Obrigado por caminhar com a gente', 'Que o Senhor abençoe a sua casa', 'Este é o último e-mail desta série. O livro e a comunidade continuam aqui, abertos, quando você quiser voltar.', 'O Senhor o abençoe e o guarde; o Senhor faça resplandecer o seu rosto sobre você e lhe conceda graça.', 'Números 6:24-25 (NVI)')
) as v (q, a, t, x, vs, rf)
where not exists (select 1 from public.email_envios e where e.quando = v.q::timestamptz);
