-- Café, Graça & Fralda · banco v23: VIPs (até 20), vídeo de até 1 minuto, stories com texto/menção/enquete/figurinha e "adicionar ao meu story", e link único de anúncio.
-- Como usar: Supabase > SQL Editor > cole tudo > Run (depois do v22). Pode rodar mais de uma vez. Não apaga dados.
-- A duração (1 minuto) e o tamanho (30 MB) do vídeo são conferidos no aparelho e pelo limite do armazenamento.

-- =============== 1. VIPs: a administração convida até 20 pessoas ===============
create table if not exists public.vips (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table public.vips enable row level security;
drop policy if exists "vips: ler" on public.vips;
create policy "vips: ler" on public.vips for select to authenticated using (user_id = auth.uid() or public.eh_admin());
revoke all on public.vips from anon, authenticated;
grant select on public.vips to authenticated;

create or replace function public.eh_vip()
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin() or exists (select 1 from public.vips where user_id = auth.uid());
$$;
create or replace function public.vip_adicionar(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'sem_permissao'; end if;
  if not exists (select 1 from public.perfis where user_id = p_user) then raise exception 'nao_encontrado'; end if;
  if not exists (select 1 from public.vips where user_id = p_user) and (select count(*) from public.vips) >= 20 then raise exception 'limite_vips'; end if;
  insert into public.vips (user_id) values (p_user) on conflict do nothing;
end $$;
create or replace function public.vip_remover(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'sem_permissao'; end if;
  delete from public.vips where user_id = p_user;
end $$;
revoke all on function public.eh_vip() from public, anon;
revoke all on function public.vip_adicionar(uuid) from public, anon;
revoke all on function public.vip_remover(uuid) from public, anon;
grant execute on function public.eh_vip() to authenticated;
grant execute on function public.vip_adicionar(uuid) to authenticated;
grant execute on function public.vip_remover(uuid) to authenticated;

-- =============== 2. Vídeo (VIP) na Mesa, nos stories e na Casa ===============
update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'application/pdf', 'video/mp4', 'video/webm', 'video/quicktime'], file_size_limit = 31457280
 where id = 'mural';

alter table public.posts add column if not exists video text;
alter table public.posts drop constraint if exists posts_video_ok;
alter table public.posts add constraint posts_video_ok check (video is null or video ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$');

create or replace function public.post_antes_de_inserir()
returns trigger language plpgsql security definer set search_path = public as $$
declare f text;
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  new.user_id := auth.uid();
  new.nome := public.primeiro_nome(auth.uid());
  new.aprovado := true;
  if new.foto is not null and split_part(new.foto, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if;
  if new.fotos is not null then
    foreach f in array new.fotos loop
      if f !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' or split_part(f, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if;
    end loop;
    new.foto := new.fotos[1];
  end if;
  if new.anexo is not null and (not public.eh_admin() or split_part(new.anexo, '/', 1) <> auth.uid()::text) then raise exception 'dados_invalidos'; end if;
  if new.link is not null and not public.eh_admin() then raise exception 'dados_invalidos'; end if;
  if new.video is not null and (not public.eh_vip() or split_part(new.video, '/', 1) <> auth.uid()::text) then raise exception 'dados_invalidos'; end if;
  if not public.eh_admin() and (select count(*) from public.posts where user_id = new.user_id and criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'muito_rapido';
  end if;
  return new;
end $$;
drop trigger if exists post_antes on public.posts;
create trigger post_antes before insert on public.posts for each row execute function public.post_antes_de_inserir();
grant insert (tipo, texto, foto, fotos, anexo, anexo_nome, link, video) on public.posts to authenticated;

update storage.buckets set allowed_mime_types = array['image/jpeg', 'application/pdf', 'video/mp4', 'video/webm', 'video/quicktime', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/webm', 'audio/ogg'] where id = 'prateleira';

-- Casa: VIPs também publicam em Novidades (sem selo oficial) e podem usar fotos, vídeos e PDFs
alter table public.pubs add column if not exists vip boolean not null default false;
create or replace function public.pub_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare f text;
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  new.user_id := auth.uid();
  new.autor := public.primeiro_nome(auth.uid());
  new.aprovado := true;
  new.vip := false;
  if not public.eh_admin() then
    new.oficial := false; new.fixado := false;
    new.vip := public.eh_vip();
    if not new.vip and (new.fotos is not null or new.videos is not null or new.docs is not null or new.docs_nomes is not null) then raise exception 'dados_invalidos'; end if;
    if new.vip then
      if new.tipo not in ('texto', 'foto', 'audio', 'pdf', 'youtube', 'link', 'video') then raise exception 'dados_invalidos'; end if;
    else
      if new.tipo not in ('texto', 'foto', 'audio', 'pdf', 'youtube', 'link') then raise exception 'dados_invalidos'; end if;
      if new.arquivo ~* '\.(mp4|webm|mov)$' and new.tipo <> 'audio' then raise exception 'dados_invalidos'; end if;
    end if;
    if (select count(*) from public.pubs where user_id = new.user_id and criado_em > now() - interval '1 hour') >= 10 then raise exception 'muito_rapido'; end if;
  end if;
  if new.arquivo is not null and split_part(new.arquivo, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if;
  if new.fotos is not null then foreach f in array new.fotos loop
    if f !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' or split_part(f, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if; end loop; end if;
  if new.videos is not null then foreach f in array new.videos loop
    if f !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$' or split_part(f, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if; end loop; end if;
  if new.docs is not null then foreach f in array new.docs loop
    if f !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$' or split_part(f, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if; end loop; end if;
  return new;
end $$;
drop trigger if exists pub_antes_t on public.pubs;
create trigger pub_antes_t before insert on public.pubs for each row execute function public.pub_antes();
grant select (id, autor, oficial, tipo, titulo, texto, arquivo, arquivo_nome, youtube, link, link_texto, fixado, aprovado, criado_em, fotos, videos, docs, docs_nomes, vip) on public.pubs to anon;

-- =============== 3. Stories: texto, menção, enquete, figurinha, vídeo e "adicionar ao meu story" ===============
alter table public.stories alter column foto drop not null;
alter table public.stories add column if not exists video text;
alter table public.stories add column if not exists elementos jsonb;
alter table public.stories add column if not exists origem uuid references public.stories (id) on delete set null;
alter table public.stories drop constraint if exists stories_video_ok;
alter table public.stories add constraint stories_video_ok check (video is null or video ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$');
alter table public.stories drop constraint if exists stories_elementos_ok;
alter table public.stories add constraint stories_elementos_ok check (elementos is null or (jsonb_typeof(elementos) = 'array' and jsonb_array_length(elementos) <= 12 and pg_column_size(elementos) <= 6000));
alter table public.stories drop constraint if exists stories_midia_ok;
alter table public.stories add constraint stories_midia_ok check (foto is not null or video is not null or origem is not null);

create or replace function public.story_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  new.user_id := auth.uid();
  new.nome := public.primeiro_nome(auth.uid());
  if new.foto is not null and split_part(new.foto, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if;
  if new.video is not null and split_part(new.video, '/', 1) <> auth.uid()::text then raise exception 'dados_invalidos'; end if;   -- vídeo de story: todos (15 s; VIP até 1 min, conferido no aparelho)
  if new.origem is not null and not exists (select 1 from public.stories o where o.id = new.origem and o.criado_em > now() - interval '24 hours') then raise exception 'dados_invalidos'; end if;
  if (select count(*) from public.stories where user_id = new.user_id and criado_em > now() - interval '1 day') >= 10 then raise exception 'muito_rapido'; end if;
  return new;
end $$;
drop trigger if exists story_antes_t on public.stories;
create trigger story_antes_t before insert on public.stories for each row execute function public.story_antes();
grant insert (foto, video, legenda, elementos, origem) on public.stories to authenticated;

-- Enquete do story: um voto por pessoa; o resultado sai por função
create table if not exists public.story_votos (
  story_id uuid not null references public.stories (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  opcao smallint not null check (opcao between 0 and 3),
  criado_em timestamptz not null default now(),
  primary key (story_id, user_id)
);
alter table public.story_votos enable row level security;
drop policy if exists "story_votos: ler o meu" on public.story_votos;
drop policy if exists "story_votos: votar" on public.story_votos;
create policy "story_votos: ler o meu" on public.story_votos for select to authenticated using (user_id = auth.uid());
create policy "story_votos: votar" on public.story_votos for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.stories s where s.id = story_id and s.criado_em > now() - interval '24 hours'));
revoke all on public.story_votos from anon, authenticated;
grant select on public.story_votos to authenticated;
grant insert (story_id, opcao) on public.story_votos to authenticated;
create or replace function public.story_enquete(p_story uuid)
returns table (opcao smallint, n bigint) language sql stable security definer set search_path = public as $$
  select v.opcao, count(*)::bigint from public.story_votos v where v.story_id = p_story group by v.opcao;
$$;
revoke all on function public.story_enquete(uuid) from public, anon;
grant execute on function public.story_enquete(uuid) to authenticated;

-- Aviso para quem foi mencionado no story (com a opção de adicionar ao próprio story)
alter table public.notificacoes add column if not exists story_id uuid references public.stories (id) on delete cascade;
alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in ('comentario', 'curtida', 'dm', 'pub_comentario', 'pub_curtida', 'alerta', 'aviso', 'mencao', 'pedido', 'casa', 'seguir', 'story_curtida', 'story_mencao'));
create or replace function public.notif_story_mencao()
returns trigger language plpgsql security definer set search_path = public as $$
declare e jsonb; alvo uuid;
begin
  if new.elementos is null then return new; end if;
  for e in select * from jsonb_array_elements(new.elementos) loop
    if e ->> 't' = 'mencao' and (e ->> 'id') ~ '^[0-9a-f-]{36}$' then
      alvo := (e ->> 'id')::uuid;
      if alvo <> new.user_id and exists (select 1 from public.perfis where user_id = alvo) then
        insert into public.notificacoes (user_id, tipo, de_nome, story_id, resumo) values (alvo, 'story_mencao', public.primeiro_nome(new.user_id), new.id, 'mencionou você no story');
      end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists zz_notif_story_mencao_t on public.stories;
create trigger zz_notif_story_mencao_t after insert on public.stories for each row execute function public.notif_story_mencao();

-- =============== 4. Link único de anúncio (aprovado e no ar, uma só vez) ===============
create table if not exists public.anuncio_convites (
  token uuid primary key default gen_random_uuid(),
  criado_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  marca text check (marca is null or char_length(marca) <= 80),
  criado_em timestamptz not null default now(),
  usado_em timestamptz,
  usado_por uuid references auth.users (id) on delete set null
);
alter table public.anuncio_convites enable row level security;
drop policy if exists "anuncio_convites: ler" on public.anuncio_convites;
create policy "anuncio_convites: ler" on public.anuncio_convites for select to authenticated using (public.eh_admin());
revoke all on public.anuncio_convites from anon, authenticated;
grant select on public.anuncio_convites to authenticated;

create or replace function public.anuncio_convite_criar(p_marca text)
returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if not public.eh_admin() then raise exception 'sem_permissao'; end if;
  insert into public.anuncio_convites (marca) values (nullif(btrim(coalesce(p_marca, '')), '')) returning token into t;
  return t;
end $$;
create or replace function public.anuncio_convite_info(p_token uuid)
returns table (marca text, valido boolean) language sql stable security definer set search_path = public as $$
  select c.marca, (c.usado_em is null) from public.anuncio_convites c where c.token = p_token;
$$;

-- os gatilhos aceitam "convite": aprovado direto, uma vez
create or replace function public.anunciantes_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare convite boolean := coalesce(current_setting('app.convite', true), '') = '1';
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  if public.esta_banido(auth.uid()) then raise exception 'conta_suspensa'; end if;
  new.whatsapp := nullif(regexp_replace(coalesce(new.whatsapp, ''), '[^0-9]', '', 'g'), '');
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    if not convite then new.status := 'pendente'; new.confiavel := false; end if;
  elsif not public.eh_admin() and not convite then
    new.status := old.status; new.confiavel := old.confiavel; new.user_id := old.user_id;
  end if;
  if public.texto_nivel(new.marca) > 0 or public.texto_proibido(new.marca) then raise exception 'conteudo_improprio'; end if;
  return new;
end $$;
drop trigger if exists anunciantes_antes_t on public.anunciantes;
create trigger anunciantes_antes_t before insert or update on public.anunciantes for each row execute function public.anunciantes_antes();

create or replace function public.ofertas_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare a public.anunciantes; convite boolean := coalesce(current_setting('app.convite', true), '') = '1';
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  if public.esta_banido(auth.uid()) then raise exception 'conta_suspensa'; end if;
  select * into a from public.anunciantes where user_id = auth.uid();
  if a.user_id is null or a.status <> 'ativo' then raise exception 'anunciante_inativo'; end if;
  if public.texto_proibido(new.titulo || ' ' || new.descricao || ' ' || coalesce(new.preco, '') || ' ' || new.marca) then raise exception 'produto_proibido'; end if;
  if public.texto_nivel(new.titulo || ' ' || new.descricao) > 0 then raise exception 'conteudo_improprio'; end if;
  if new.validade < current_date or new.validade > current_date + 60 then raise exception 'dados_invalidos'; end if;
  if (select count(*) from public.ofertas where user_id = auth.uid() and criado_em > now() - interval '1 day') >= 5 then raise exception 'muito_rapido'; end if;
  new.user_id := auth.uid(); new.marca := a.marca; new.cliques := 0;
  new.status := case when convite or a.confiavel then 'aprovada' else 'pendente' end;
  return new;
end $$;
drop trigger if exists ofertas_antes_t on public.ofertas;
create trigger ofertas_antes_t before insert on public.ofertas for each row execute function public.ofertas_antes();

create or replace function public.anuncio_convite_usar(p_token uuid, p_marca text, p_whatsapp text, p_instagram text, p_cidade text,
  p_titulo text, p_descricao text, p_preco text, p_cupom text, p_link text, p_categoria text, p_dias int, p_foto text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.anuncio_convites; oid uuid; marca text := btrim(coalesce(p_marca, ''));
begin
  if auth.uid() is null then raise exception 'login_necessario'; end if;
  select * into c from public.anuncio_convites where token = p_token for update;
  if c.token is null or c.usado_em is not null then raise exception 'convite_invalido'; end if;
  if char_length(marca) < 2 then raise exception 'dados_invalidos'; end if;
  perform set_config('app.convite', '1', true);
  insert into public.anunciantes (user_id, marca, tipo, instagram, whatsapp, cidade, status)
  values (auth.uid(), marca, 'loja', nullif(btrim(coalesce(p_instagram, '')), ''), nullif(regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g'), ''), nullif(btrim(coalesce(p_cidade, '')), ''), 'ativo')
  on conflict (user_id) do update set marca = excluded.marca, status = 'ativo', instagram = excluded.instagram, whatsapp = excluded.whatsapp, cidade = excluded.cidade;
  insert into public.ofertas (titulo, descricao, preco, cupom, link, foto, categoria, validade)
  values (btrim(p_titulo), coalesce(p_descricao, ''), nullif(btrim(coalesce(p_preco, '')), ''), nullif(btrim(coalesce(p_cupom, '')), ''), btrim(p_link), nullif(p_foto, ''), coalesce(nullif(p_categoria, ''), 'Outros'), current_date + greatest(1, least(coalesce(p_dias, 30), 60)))
  returning id into oid;
  update public.anuncio_convites set usado_em = now(), usado_por = auth.uid() where token = p_token;
  return oid;
end $$;
revoke all on function public.anuncio_convite_criar(text) from public, anon;
revoke all on function public.anuncio_convite_info(uuid) from public, anon;
revoke all on function public.anuncio_convite_usar(uuid, text, text, text, text, text, text, text, text, text, text, int, text) from public, anon;
grant execute on function public.anuncio_convite_criar(text) to authenticated;
grant execute on function public.anuncio_convite_info(uuid) to authenticated;
grant execute on function public.anuncio_convite_usar(uuid, text, text, text, text, text, text, text, text, text, text, int, text) to authenticated;
