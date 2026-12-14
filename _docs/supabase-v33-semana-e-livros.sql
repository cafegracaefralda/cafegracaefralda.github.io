-- Café, Graça & Fralda · banco v33: dois tipos de postagem da Casa com espaço próprio no site: "semana" (a postagem da semana) e "livro" (os livros).
-- Os posts automáticos das quartas passam a nascer como "semana". Rode DEPOIS do v32, uma vez. Pode rodar de novo sem problema. Não apaga dados.
alter table public.pubs drop constraint if exists pubs_tipo_check;
alter table public.pubs add constraint pubs_tipo_check check (tipo in ('texto', 'foto', 'video', 'audio', 'pdf', 'youtube', 'link', 'aviso', 'devocional', 'evento', 'parceiro', 'semana', 'livro'));

create or replace function public.emails_reivindicar()
returns setof public.email_envios language plpgsql security definer set search_path = public as $$
declare e public.email_envios; admin_id uuid; admin_mail text; novo uuid; corpo text;
begin
  update public.email_envios set status = 'perdido' where status = 'programado' and quando <= now() - interval '12 hours';
  update public.email_envios set status = 'enviando'
    where id = (select id from public.email_envios where status = 'programado' and quando <= now() order by quando limit 1 for update skip locked)
    returning * into e;
  if e.id is null then return; end if;
  if e.publicar and e.pub_id is null then
    select u.id, u.email into admin_id, admin_mail from auth.users u join public.admins a on lower(a.email) = lower(u.email) order by u.created_at limit 1;
    if admin_id is not null then
      perform set_config('request.jwt.claim.sub', admin_id::text, true);
      perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'email', admin_mail, 'role', 'authenticated')::text, true);
      corpo := e.texto || case when e.versiculo is not null then E'\n\n“' || e.versiculo || E'”\n' || coalesce(e.referencia, '') else E'\n\n' || coalesce(e.referencia, '') end;
      insert into public.pubs (tipo, titulo, texto, oficial, fixado) values ('semana', e.titulo, left(corpo, 2000), true, false) returning id into novo;
      update public.email_envios set pub_id = novo, link = 'https://cafegracaefralda.com.br/#pub/' || novo where id = e.id returning * into e;
    end if;
  end if;
  return next e;
end $$;
revoke all on function public.emails_reivindicar() from public, anon, authenticated;
grant execute on function public.emails_reivindicar() to service_role;
select (select count(*) from public.pubs where tipo in ('semana', 'livro')) as postagens_semana_e_livro;
