-- Café, Graça & Fralda · banco v31: um envio extra, quarta 02/12/2026 às 20h30 (Brasília), antes da série das 13 quartas.
-- Rode DEPOIS do v29. Pode rodar de novo sem duplicar. Se a hora já passou (mais de 12 horas), o envio vira "perdido" e não sai.
insert into public.email_envios (quando, assunto, titulo, texto, versiculo, referencia, link)
select '2026-12-02 20:30:00-03'::timestamptz, 'O livro já está na mesa ☕', 'Tem um livro esperando por você',
       'Preparamos um espaço para as famílias que querem conversar sobre fé no meio da rotina real: fralda, pressa e cansaço. O livro completo está na comunidade, sem custo e sem pressa.',
       'Estas palavras que hoje lhe ordeno estarão no seu coração. Ensine-as com persistência a seus filhos.', 'Deuteronômio 6:6-7 (NVI)', 'https://cafegracaefralda.com.br/#inicio'
where not exists (select 1 from public.email_envios e where e.quando = '2026-12-02 20:30:00-03'::timestamptz);
-- O de 09/12 deixa de repetir o mesmo convite
update public.email_envios set assunto = 'Já leu um trecho esta semana?', titulo = 'Um pedaço por semana já muda a casa',
  texto = 'Não precisa ler tudo de uma vez. Pegue um café, abra o livro e leia só um trecho. Depois conte pra gente, na comunidade, o que ficou no coração.'
where quando = '2026-12-09 20:30:00-03'::timestamptz and status = 'programado';
select to_char(quando at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as quando, status, assunto from public.email_envios order by quando limit 3;
