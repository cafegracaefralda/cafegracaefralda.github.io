-- Café, Graça & Fralda · banco v25: a administração escolhe qual postagem fixada fica por cima ("Subir ao topo").
-- Rode DEPOIS do v23, uma vez.
alter table public.pubs add column if not exists topo_em timestamptz;
grant select (topo_em) on public.pubs to anon, authenticated;
grant update (topo_em) on public.pubs to authenticated;
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'pubs' and column_name = 'topo_em';
