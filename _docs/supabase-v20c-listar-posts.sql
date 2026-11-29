-- Café, Graça & Fralda · PASSO 1 da limpeza (SÓ LEITURA, não apaga nada): lista as postagens com foto das últimas 72 h,
-- para achar o ID da postagem que deve ficar. Depois, o passo 2 apaga todo o resto menos esse ID.
select 'posts' as tabela, id, user_id, left(coalesce(texto,''), 60) as texto, coalesce(array_length(fotos,1),0) as fotos, criado_em
  from public.posts where criado_em > now() - interval '72 hours'
union all
select 'pubs', id, user_id, left(coalesce(texto,''), 60), coalesce(array_length(fotos,1),0), criado_em
  from public.pubs where criado_em > now() - interval '72 hours'
order by criado_em desc;
