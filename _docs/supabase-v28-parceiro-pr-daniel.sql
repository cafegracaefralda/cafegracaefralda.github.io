-- Café, Graça & Fralda · banco v28: deixa o Pr. Daniel Moura cadastrado como parceiro da Casa (foco: família).
-- Rode DEPOIS do v27, uma vez. Pode rodar de novo sem problema (atualiza o mesmo cadastro). Não apaga dados.
-- Quando ele entrar com este e-mail, o acesso já está liberado. Se ele já tiver entrado antes, o vínculo é feito agora.
insert into public.parceiros (email, tipo, nome, titulo, igreja, foco, bio, user_id)
values ('prdanieldasilvamoura@yahoo.com', 'pastor', 'Pr. Daniel Moura', 'Pastor', 'Peniel Recife', 'Família',
        'Pastor da Peniel Recife. Escreve sobre família.',
        (select id from auth.users where lower(email) = 'prdanieldasilvamoura@yahoo.com' limit 1))
on conflict (lower(email)) do update
  set tipo = excluded.tipo, nome = excluded.nome, titulo = excluded.titulo, igreja = excluded.igreja, foco = excluded.foco,
      ativo = true, user_id = coalesce(public.parceiros.user_id, excluded.user_id);
select nome, titulo, igreja, foco, ativo, (user_id is not null) as ja_entrou from public.parceiros where lower(email) = 'prdanieldasilvamoura@yahoo.com';
