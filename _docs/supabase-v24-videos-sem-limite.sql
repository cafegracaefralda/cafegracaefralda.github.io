-- Café, Graça & Fralda · banco v24: vídeos sem limite de tamanho do nosso lado (stories, Mesa e A Casa).
-- Tira o teto de 30 MB dos depósitos de arquivos. O teto geral do projeto no Supabase continua valendo
-- (Storage > Settings > "Upload file size limit": no plano grátis é 50 MB). Rode DEPOIS do v23, uma vez.
update storage.buckets set file_size_limit = null where id in ('mural', 'prateleira');
select id, file_size_limit, allowed_mime_types from storage.buckets where id in ('mural', 'prateleira');
