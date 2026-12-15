-- Café, Graça & Fralda · banco v35: publica AGORA a postagem da semana de 16/12 em A Casa, já aceitando comentários.
-- Rode DEPOIS do v33 e do v34, uma vez. Se rodar de novo, não duplica. O e-mail de 16/12 passa a apontar para este mesmo post (não cria outro).
alter table public.pubs drop constraint if exists pubs_tipo_check;
alter table public.pubs add constraint pubs_tipo_check check (tipo in ('texto', 'foto', 'video', 'audio', 'pdf', 'youtube', 'link', 'aviso', 'devocional', 'evento', 'parceiro', 'semana', 'livro'));
do $v35$
declare admin_id uuid; admin_mail text; novo uuid; env public.email_envios;
begin
  select * into env from public.email_envios where quando = '2026-12-16 20:30:00-03'::timestamptz limit 1;
  if env.id is null or env.pub_id is not null then raise notice 'nada a fazer (já publicado ou envio inexistente)'; return; end if;
  select u.id, u.email into admin_id, admin_mail from auth.users u join public.admins a on lower(a.email) = lower(u.email) order by u.created_at limit 1;
  if admin_id is null then raise exception 'nenhum administrador encontrado'; end if;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'email', admin_mail, 'role', 'authenticated')::text, true);
  insert into public.pubs (tipo, titulo, texto, oficial, fixado) values ('semana', $p$É birra ou o cérebro ainda está em obras?$p$, $p$O "nada" nunca é nada. A frustração de sentir algo grande por dentro e não ter palavras para explicar costuma virar grito.

O livro usa a imagem de uma casa de dois andares: no térreo moram o medo, a raiva e o impulso; lá em cima, o raciocínio e o autocontrole. E a escada entre os dois ainda está em obras durante toda a infância. Quando a tempestade sobe, o andar de cima fica sem energia para pensar. Por isso, primeiro acolha ("Eu entendo que você ficou bravo porque queria o carrinho"). Depois ajude a pensar e firme o limite ("mas bater não pode; vamos respirar juntos"). E lembre: seu filho não é um adulto pequeno, nem tem MBA em autocontrole.

🏠 Tarefa da semana: Antes de corrigir um choro "do nada", três perguntas. Está com fome, sono ou cansaço? Está tentando dizer algo que não sabe dizer? Precisa de colo antes de precisar de regra? E avise cinco minutos antes de mudar de atividade.

Para todo mundo participar:
• Mãe ou pai solo? Fique só com uma das três perguntas e use hoje. Ninguém precisa dar conta de tudo.
• Ainda sem filhos? Faça as três perguntas a uma pessoa querida que anda irritada: fome, cansaço ou precisa de colo?
• Filhos grandes ou netos? Pergunte a alguém da família: “O que você sentiu e ficou sem palavras para explicar?”
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual foi a "birra" mais intrigante que você já viu? E o que, no fim, estava por trás dela?

📍 Indicações: Psicólogo infantil, fonoaudióloga, terapeuta ocupacional ou pediatra que te ajudou a entender seu filho? Indique na Vizinhança, em Saúde.

Do livro Entre o Café e a Fralda, tem Graça, capítulo 8.

📲 Fale com o autor: WhatsApp (81) 99270-2353 · Instagram @denny___silva (instagram.com/denny___silva)

“Jesus ia crescendo em sabedoria, estatura e graça diante de Deus e dos homens.”
Lucas 2:52 (NVI)$p$, true, false) returning id into novo;
  update public.email_envios set pub_id = novo, link = 'https://cafegracaefralda.com.br/#pub/' || novo where id = env.id;
end $v35$;
select p.tipo, left(p.titulo, 50) as titulo, p.oficial, e.status, e.link from public.pubs p left join public.email_envios e on e.pub_id = p.id where p.tipo = 'semana' order by p.criado_em desc limit 3;
