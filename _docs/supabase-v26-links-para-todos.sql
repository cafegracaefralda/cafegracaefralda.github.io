-- Café, Graça & Fralda · banco v26: todo mundo pode compartilhar link na Mesa (cartão de link no post; os links no texto já valiam).
-- Rode DEPOIS do v23, uma vez. Só tira a trava "link só da administração" do gatilho de posts; o resto fica igual.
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
  if new.video is not null and (not public.eh_vip() or split_part(new.video, '/', 1) <> auth.uid()::text) then raise exception 'dados_invalidos'; end if;
  if not public.eh_admin() and (select count(*) from public.posts where user_id = new.user_id and criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'muito_rapido';
  end if;
  return new;
end $$;
drop trigger if exists post_antes on public.posts;
create trigger post_antes before insert on public.posts for each row execute function public.post_antes_de_inserir();
