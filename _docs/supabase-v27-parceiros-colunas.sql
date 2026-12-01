-- Café, Graça & Fralda · banco v27: Parceiros da Casa (pastores, igrejas e profissionais) e Colunas.
-- A administração cadastra o parceiro pelo e-mail; quando a pessoa entra com aquele e-mail, o acesso já está liberado.
-- Parceiro escreve Colunas (textos longos), com curtidas e comentários; modera os comentários das próprias colunas.
-- Rode DEPOIS do v26, uma vez. Pode rodar de novo sem problema. Não apaga dados.

-- =============== 1. Parceiros ===============
create table if not exists public.parceiros (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and char_length(email) <= 120),
  user_id uuid references auth.users (id) on delete set null,
  tipo text not null default 'pastor' check (tipo in ('pastor', 'igreja', 'profissional')),
  nome text not null check (char_length(nome) between 2 and 80),
  titulo text check (titulo is null or char_length(titulo) <= 60),
  igreja text check (igreja is null or char_length(igreja) <= 80),
  foco text check (foco is null or char_length(foco) <= 80),
  bio text check (bio is null or char_length(bio) <= 600),
  instagram text check (instagram is null or char_length(instagram) <= 60),
  whatsapp text check (whatsapp is null or whatsapp ~ '^55[0-9]{10,11}$'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index if not exists parceiros_email_u on public.parceiros (lower(email));
create index if not exists parceiros_user_i on public.parceiros (user_id);
alter table public.parceiros enable row level security;

drop policy if exists "parceiros: ver ativos" on public.parceiros;
create policy "parceiros: ver ativos" on public.parceiros for select to anon, authenticated using (ativo);
drop policy if exists "parceiros: editar o proprio perfil" on public.parceiros;
create policy "parceiros: editar o proprio perfil" on public.parceiros for update to authenticated using (user_id = auth.uid() and ativo) with check (user_id = auth.uid() and ativo);

revoke all on public.parceiros from anon, authenticated;
grant select (id, user_id, tipo, nome, titulo, igreja, foco, bio, instagram, whatsapp, ativo, criado_em) on public.parceiros to anon, authenticated;
grant update (foco, bio, instagram, whatsapp) on public.parceiros to authenticated;   -- o e-mail e os dados de acesso só a administração muda (funções abaixo)

create or replace function public.eh_parceiro()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parceiros where user_id = auth.uid() and ativo);
$$;

-- Ao entrar, a pessoa é ligada ao cadastro que tem o mesmo e-mail. Devolve o cadastro (ou nada).
create or replace function public.parceiro_vincular()
returns setof public.parceiros language plpgsql security definer set search_path = public as $$
declare mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null or mail = '' then return; end if;
  update public.parceiros set user_id = auth.uid() where lower(email) = mail and ativo and (user_id is null or user_id = auth.uid());
  return query select * from public.parceiros where user_id = auth.uid() and ativo limit 1;
end $$;

-- Administração: cadastrar ou atualizar (pelo id ou pelo e-mail)
create or replace function public.parceiro_salvar(p_id uuid, p_email text, p_tipo text, p_nome text, p_titulo text, p_igreja text, p_foco text, p_bio text, p_instagram text, p_whatsapp text)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid; mail text := lower(trim(coalesce(p_email, '')));
begin
  if not public.eh_admin() then raise exception 'nao_autorizado'; end if;
  select id into rid from public.parceiros where id = p_id or lower(email) = mail limit 1;
  if rid is null then
    insert into public.parceiros (email, tipo, nome, titulo, igreja, foco, bio, instagram, whatsapp, user_id)
    values (mail, coalesce(p_tipo, 'pastor'), trim(p_nome), nullif(trim(p_titulo), ''), nullif(trim(p_igreja), ''), nullif(trim(p_foco), ''), nullif(trim(p_bio), ''), nullif(trim(p_instagram), ''), nullif(p_whatsapp, ''),
            (select id from auth.users where lower(email) = mail limit 1))
    returning id into rid;
  else
    update public.parceiros set email = mail, tipo = coalesce(p_tipo, tipo), nome = trim(p_nome), titulo = nullif(trim(p_titulo), ''), igreja = nullif(trim(p_igreja), ''),
      foco = nullif(trim(p_foco), ''), bio = nullif(trim(p_bio), ''), instagram = nullif(trim(p_instagram), ''), whatsapp = nullif(p_whatsapp, ''), ativo = true,
      user_id = coalesce(user_id, (select id from auth.users where lower(email) = mail limit 1))
    where id = rid;
  end if;
  return rid;
end $$;
create or replace function public.parceiro_ativar(p_id uuid, p_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'nao_autorizado'; end if;
  update public.parceiros set ativo = p_ativo where id = p_id;
end $$;
-- Administração: lista com e-mail (o e-mail nunca aparece para os outros)
create or replace function public.parceiros_admin_lista()
returns setof public.parceiros language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'nao_autorizado'; end if;
  return query select * from public.parceiros order by criado_em desc;
end $$;
revoke all on function public.eh_parceiro(), public.parceiro_vincular(), public.parceiro_salvar(uuid, text, text, text, text, text, text, text, text, text), public.parceiro_ativar(uuid, boolean), public.parceiros_admin_lista() from public, anon;
grant execute on function public.eh_parceiro(), public.parceiro_vincular(), public.parceiro_salvar(uuid, text, text, text, text, text, text, text, text, text), public.parceiro_ativar(uuid, boolean), public.parceiros_admin_lista() to authenticated;

-- =============== 2. Colunas ===============
create table if not exists public.colunas (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 3 and 140),
  resumo text check (resumo is null or char_length(resumo) <= 240),
  texto text not null check (char_length(texto) between 20 and 20000),
  capa text check (capa is null or capa ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  publicada boolean not null default true,
  criado_em timestamptz not null default now(),
  editado_em timestamptz
);
create index if not exists colunas_idx on public.colunas (publicada, criado_em desc);
create index if not exists colunas_parceiro_i on public.colunas (parceiro_id, criado_em desc);
alter table public.colunas enable row level security;

drop policy if exists "colunas: ver" on public.colunas;
create policy "colunas: ver" on public.colunas for select to anon, authenticated using (publicada or user_id = auth.uid() or public.eh_admin());
drop policy if exists "colunas: escrever" on public.colunas;
create policy "colunas: escrever" on public.colunas for insert to authenticated
  with check (user_id = auth.uid() and public.eh_parceiro() and exists (select 1 from public.parceiros p where p.id = parceiro_id and p.user_id = auth.uid() and p.ativo));
drop policy if exists "colunas: editar" on public.colunas;
create policy "colunas: editar" on public.colunas for update to authenticated using (user_id = auth.uid() or public.eh_admin()) with check (user_id = auth.uid() or public.eh_admin());
drop policy if exists "colunas: apagar" on public.colunas;
create policy "colunas: apagar" on public.colunas for delete to authenticated using (user_id = auth.uid() or public.eh_admin());

revoke all on public.colunas from anon, authenticated;
grant select on public.colunas to anon, authenticated;
grant insert (parceiro_id, titulo, resumo, texto, capa, publicada) on public.colunas to authenticated;
grant update (titulo, resumo, texto, capa, publicada) on public.colunas to authenticated;
grant delete on public.colunas to authenticated;

create or replace function public.coluna_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid(); new.criado_em := now(); new.editado_em := null;
    if new.capa is not null and split_part(new.capa, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if;
    if not public.eh_admin() and (select count(*) from public.colunas where user_id = new.user_id and criado_em > now() - interval '1 hour') >= 10 then raise exception 'muito_rapido'; end if;
  else
    new.user_id := old.user_id; new.parceiro_id := old.parceiro_id; new.criado_em := old.criado_em; new.editado_em := now();
    if new.capa is not null and new.capa is distinct from old.capa and split_part(new.capa, '/', 1) <> old.user_id::text then raise exception 'dados_invalidos'; end if;
  end if;
  return new;
end $$;
drop trigger if exists coluna_antes_t on public.colunas;
create trigger coluna_antes_t before insert or update on public.colunas for each row execute function public.coluna_antes();

-- Curtidas
create table if not exists public.coluna_curtidas (
  coluna_id uuid not null references public.colunas (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (coluna_id, user_id)
);
alter table public.coluna_curtidas enable row level security;
drop policy if exists "coluna_curtidas: ver" on public.coluna_curtidas;
create policy "coluna_curtidas: ver" on public.coluna_curtidas for select to anon, authenticated using (true);
drop policy if exists "coluna_curtidas: curtir" on public.coluna_curtidas;
create policy "coluna_curtidas: curtir" on public.coluna_curtidas for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "coluna_curtidas: descurtir" on public.coluna_curtidas;
create policy "coluna_curtidas: descurtir" on public.coluna_curtidas for delete to authenticated using (user_id = auth.uid());
revoke all on public.coluna_curtidas from anon, authenticated;
grant select on public.coluna_curtidas to anon, authenticated;
grant insert (coluna_id) on public.coluna_curtidas to authenticated;
grant delete on public.coluna_curtidas to authenticated;

-- Comentários (o parceiro apaga os das próprias colunas; a administração apaga qualquer um)
create table if not exists public.coluna_comentarios (
  id uuid primary key default gen_random_uuid(),
  coluna_id uuid not null references public.colunas (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null default '',
  texto text not null check (char_length(texto) between 1 and 600),
  criado_em timestamptz not null default now()
);
create index if not exists coluna_cm_i on public.coluna_comentarios (coluna_id, criado_em);
alter table public.coluna_comentarios enable row level security;
drop policy if exists "coluna_cm: ver" on public.coluna_comentarios;
create policy "coluna_cm: ver" on public.coluna_comentarios for select to anon, authenticated
  using (exists (select 1 from public.colunas c where c.id = coluna_id and (c.publicada or c.user_id = auth.uid() or public.eh_admin())));
drop policy if exists "coluna_cm: comentar" on public.coluna_comentarios;
create policy "coluna_cm: comentar" on public.coluna_comentarios for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.colunas c where c.id = coluna_id and c.publicada));
drop policy if exists "coluna_cm: apagar" on public.coluna_comentarios;
create policy "coluna_cm: apagar" on public.coluna_comentarios for delete to authenticated
  using (user_id = auth.uid() or public.eh_admin() or exists (select 1 from public.colunas c where c.id = coluna_id and c.user_id = auth.uid()));
revoke all on public.coluna_comentarios from anon, authenticated;
grant select on public.coluna_comentarios to anon, authenticated;
grant insert (coluna_id, texto) on public.coluna_comentarios to authenticated;
grant delete on public.coluna_comentarios to authenticated;

create or replace function public.coluna_cm_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid(); new.nome := public.primeiro_nome(auth.uid()); new.criado_em := now();
  if (select count(*) from public.coluna_comentarios where user_id = new.user_id and criado_em > now() - interval '1 minute') >= 10 then raise exception 'muito_rapido'; end if;
  return new;
end $$;
drop trigger if exists coluna_cm_antes_t on public.coluna_comentarios;
create trigger coluna_cm_antes_t before insert on public.coluna_comentarios for each row execute function public.coluna_cm_antes();
