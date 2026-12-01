-- Café, Graça & Fralda · banco v32: os envios das quartas viram POSTS DE VERDADE, baseados no livro "Entre a Fralda e a Bíblia".
-- Cada quarta, às 20h30 (Brasília): o post é publicado em A Casa (oficial, com aviso no sininho) e o MESMO conteúdo vai por e-mail,
-- com o botão levando ao post. 13 posts, de 09/12/2026 a 03/03/2027, um capítulo por semana. O envio de 02/12 (apresentação do livro) continua só por e-mail.
-- Rode DEPOIS do v31, uma vez. Pode rodar de novo sem duplicar. Os textos podem ser editados em Painel > E-mails antes de cada quarta.

alter table public.email_envios add column if not exists publicar boolean not null default false;
alter table public.email_envios add column if not exists pub_id uuid references public.pubs (id) on delete set null;
alter table public.email_envios drop constraint if exists email_envios_titulo_check;
alter table public.email_envios add constraint email_envios_titulo_check check (char_length(titulo) between 3 and 120);
alter table public.email_envios drop constraint if exists email_envios_texto_check;
alter table public.email_envios add constraint email_envios_texto_check check (char_length(texto) between 3 and 1800);
grant update (publicar) on public.email_envios to authenticated;

-- Pega o próximo envio na hora; se for um "post de verdade", publica em A Casa (como administração) e põe o link do post no botão.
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
      insert into public.pubs (tipo, titulo, texto, oficial, fixado) values ('devocional', e.titulo, left(corpo, 2000), true, false) returning id into novo;
      update public.email_envios set pub_id = novo, link = 'https://cafegracaefralda.com.br/#pub/' || novo where id = e.id returning * into e;
    end if;
  end if;
  return next e;
end $$;
revoke all on function public.emails_reivindicar() from public, anon, authenticated;
grant execute on function public.emails_reivindicar() to service_role;

-- Os 13 posts (atualiza os envios das quartas, desde que ainda não tenham sido enviados)

update public.email_envios set assunto = $t$Birra ou sentimento grande demais? ☕$t$, titulo = $t$É birra ou ele ainda não sabe o que fazer com o que sente?$t$, texto = $t$Quando seu filho chorar "do nada", lembre: o "nada" nunca é nada.

A frustração de sentir algo grande por dentro e não ter palavras para explicar costuma virar grito. O cérebro da criança é como uma casa de dois andares: lá embaixo moram o medo, a raiva e o impulso; lá em cima, o raciocínio e o autocontrole. E a escada entre os dois ainda está em obras. Quando a tempestade sobe, o andar de cima desliga.

Por isso, primeiro acolha ("Eu entendo que você ficou bravo porque queria o carrinho"). Depois ajude a pensar e firme o limite ("mas bater não pode; vamos respirar juntos").

🏠 Tarefa da semana: antes da bronca, três perguntas. Ele está com fome, sono ou cansaço? Está tentando dizer algo que não sabe dizer? Precisa de colo antes de precisar de regra?

Para todo mundo participar:
• Mãe ou pai solo? Fique só com uma das três perguntas e use hoje. Ninguém precisa dar conta de tudo.
• Ainda sem filhos? Faça as três perguntas a uma pessoa querida que anda irritada: fome, cansaço ou precisa de colo?
• Filhos grandes ou netos? Pergunte a alguém da família: “O que você sentiu e ficou sem palavras para explicar?”
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual foi a "birra" mais intrigante que você já viu? E o que, no fim, estava por trás dela?

📍 Indicações: Psicólogo infantil, fonoaudióloga, terapeuta ocupacional ou pediatra que te ajudou a entender seu filho? Indique na Vizinhança, em Saúde.

Do livro Entre a Fralda e a Bíblia, capítulo 13.$t$, versiculo = null, referencia = $t$Provérbios 20:5$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2026-12-09 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Os três minutos que não ensinaram nada ☕$t$, titulo = $t$Os três minutos que não ensinaram nada$t$, texto = $t$Parar um comportamento à força é fácil. Formar o coração por trás dele exige conversa.

Se a pausa vira uma luta física, o cérebro da criança fica preso no modo de defesa e não reflete sobre nada. O comportamento até para, mas o que ela aprendeu foi só a suportar a força de quem manda.

O caminho do livro tem sete passos simples: primeiro eu me acalmo; desço à altura dos olhos dele; nomeio o fato sem rotular ("Você bateu no seu irmão", e não "Você é mau"); pergunto o que ele sentiu; apresento uma consequência proporcional; ajudo a consertar o estrago; e termino com um abraço de reconexão.

🏠 Tarefa da semana: antes de dormir, avalie a sua última correção do dia: "Minha reação produziu medo, obediência mecânica ou compreensão?" Se foi só medo, amanhã comece pedindo perdão e conversando de novo.

Para todo mundo participar:
• Mãe ou pai solo? Antes de dormir, só esta pergunta: “Minha reação gerou medo ou compreensão?” Sem culpa, só para recomeçar.
• Ainda sem filhos? Combine com seu cônjuge ou com alguém querido uma palavra para pedir pausa antes de uma discussão.
• Filhos grandes ou netos? Pedir perdão por uma correção do passado também cura. Escolha uma e converse.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual frase você jurava que nunca diria ao seu filho e disse? O que você fez para consertar depois?

📍 Indicações: Grupo de pais, curso, psicólogo de família ou conselheiro que te ajudou a corrigir sem esmagar? Indique na Vizinhança, em Família ou Saúde.

Do livro Entre a Fralda e a Bíblia, capítulo 15.$t$, versiculo = $t$Nenhum castigo parece ser motivo de alegria no momento, mas sim de tristeza. Mais tarde, porém, produz fruto de justiça e paz para aqueles que por ele foram exercitados.$t$, referencia = $t$Hebreus 12:11 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2026-12-16 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Deus também está na hora do banho ☕$t$, titulo = $t$Deus não mora só no domingo$t$, texto = $t$Perto do Natal, uma lembrança boa: Deus não ficou só no templo. Ele veio morar entre nós.

No século XVII, um monge chamado Irmão Lourenço descobriu, lavando panelas num mosteiro, que o tempo do trabalho não precisa ficar separado do tempo da oração. Se Deus estava entre as panelas, ele também está entre as fraldas e a espuma do banho.

Agradeça pelas mãozinhas na hora do sabonete, cante no carro e faça orações curtas e alegres antes do almoço. Ninguém aguenta um discurso de dez minutos com a comida esfriando no prato.

🏠 Tarefa da semana: antes de dormir, uma oração de quinze segundos junto com o seu filho, agradecendo por uma alegria do dia e pedindo proteção para a noite.

Para todo mundo participar:
• Mãe ou pai solo? Uma oração de quinze segundos no travesseiro conta: agradeça por uma alegria do dia.
• Ainda sem filhos? Ore quinze segundos no meio de uma tarefa da casa, agradecendo por uma pessoa que Deus colocou perto.
• Filhos grandes ou netos? Ligue e ore quinze segundos, por telefone, com um deles.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual é a oração de quinze segundos da sua casa? Escreva aqui para outras famílias roubarem a ideia.

📍 Indicações: Conhece uma igreja que acolhe bem quem tem criança pequena (sala infantil, culto curto, gente simpática)? Indique na Vizinhança, em Fé e religião.

Do livro Entre a Fralda e a Bíblia, capítulo 24.$t$, versiculo = $t$Portanto, quer vocês comam, bebam ou façam qualquer outra coisa, façam tudo para a glória de Deus.$t$, referencia = $t$1 Coríntios 10:31 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2026-12-23 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Ele não precisa de um pai perfeito ☕$t$, titulo = $t$Ele não precisa de um pai perfeito. Precisa de um que volte.$t$, texto = $t$Para fechar o ano: você não precisa ter acertado tudo.

O pediatra e psicanalista Donald Winnicott falava em cuidado "suficientemente bom": crianças não precisam de pais infalíveis, mas de adultos confiáveis que consertam o vínculo quando falham. Presença real não é estar disponível 24 horas por dia. É estar inteiro nos minutos em que você está ali. Quinze minutos no chão, sem celular, valem mais do que quatro horas na mesma sala respondendo mensagens.

🏠 Tarefa da semana: reserve quinze minutos hoje para entrar no universo do seu filho (blocos, bola, desenho ou conversa), com o celular em outro cômodo.

Para todo mundo participar:
• Mãe ou pai solo? Quinze minutos, celular longe. Pode ser no sofá, lendo junto. Perfeito demais não precisa.
• Ainda sem filhos? Dê quinze minutos de atenção total, sem celular, a um sobrinho, afilhado, vizinho ou amigo.
• Filhos grandes ou netos? Quinze minutos de chamada de vídeo, só ouvindo, valem muito.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Quando foi a última vez que você voltou para pedir perdão ao seu filho? Como ele reagiu?

📍 Indicações: Qual lugar da sua cidade é bom para passar quinze minutos de qualidade com as crianças (praça, parque, biblioteca, sorveteria)? Indique na Vizinhança, em Lazer ou Praças e parques.

Do livro Entre a Fralda e a Bíblia, capítulo 21.$t$, versiculo = $t$Como um pai tem compaixão de seus filhos, assim o Senhor tem compaixão dos que o temem.$t$, referencia = $t$Salmos 103:13 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2026-12-30 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$A estratégia de Moisés para a fé não morrer em casa ☕$t$, titulo = $t$Sermão longo cansa. Repetição afetuosa fica.$t$, texto = $t$Começando o ano com uma pergunta de pai e mãe: como passar adiante uma fé que eu vivi para filhos que nasceram depois da minha história?

Em Deuteronômio 6:4-9, Moisés entrega uma pedagogia de casa em quatro passos. Amar primeiro no próprio coração: antes de ensinar, a Palavra precisa estar viva em você. Afiar no dia a dia: ao andar pelo caminho, ao deitar e ao levantar, com repetição curta e afetuosa, nunca sermão longo. Deixar sinais visíveis na casa. E responder com histórias quando eles perguntarem.

🏠 Tarefa da semana: o pote das pedras. Pegue um pote de vidro para a cozinha. Toda vez que Deus responder uma oração ou livrar a família de um aperto, escreva num papelzinho e coloque dentro. A cada três meses, abram juntos.

Para todo mundo participar:
• Mãe ou pai solo? O pote vale do mesmo jeito: um papelzinho por livramento, lido por você e pelas crianças.
• Ainda sem filhos? Comece o seu pote: ele vai contar a fidelidade de Deus a quem vier depois.
• Filhos grandes ou netos? Abram um pote juntos e contem os livramentos da família em voz alta.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual é a "pedra" (um livramento) que a sua família guarda para lembrar da fidelidade de Deus? Conte uma.

📍 Indicações: Livraria, loja ou projeto que tem Bíblia e livros bons para crianças? Indique na Vizinhança, em Fé e religião ou Educação.

Do livro Entre a Fralda e a Bíblia, capítulo 17.$t$, versiculo = $t$Estas palavras que hoje lhe ordeno estarão no seu coração. Ensine-as com persistência a seus filhos.$t$, referencia = $t$Deuteronômio 6:6-7 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-01-06 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$O peso da boca: abençoar em vez de rotular ☕$t$, titulo = $t$Abençoar nossos filhos em vez de rotular$t$, texto = $t$Para o adulto cansado, "Você é muito teimoso!" foi só um desabafo de cinco segundos. Para a criança, cuja identidade ainda está sendo esculpida, a voz do pai e da mãe soa como um decreto sobre quem ela é.

O livro lembra uma cena de Gênesis 35: Raquel chamou o recém-nascido de Benoni, "filho da minha dor". Jacó interveio na hora e mudou o nome para Benjamim, "filho da minha mão direita". O pai recusou o rótulo de dor e declarou destino sobre o filho.

Troque a etiqueta por uma palavra que corrige e abençoa: em vez de "Você é muito teimoso", diga "Você tem opinião forte, e eu vou te ajudar a usar essa firmeza para o bem."

🏠 Tarefa da semana: diga em voz alta, hoje, três qualidades que Deus colocou no seu filho.

Para todo mundo participar:
• Mãe ou pai solo? Diga as três qualidades hoje, olhando nos olhos: a sua voz é o espelho que eles mais ouvem.
• Ainda sem filhos? Diga três qualidades de uma pessoa querida a ela, olhando nos olhos.
• Filhos grandes ou netos? Nunca é tarde: mande uma mensagem com três qualidades que você admira nele ou nela.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual é a bênção, o apelido carinhoso ou a frase que a sua casa repete e que fez diferença na vida de alguém?

📍 Indicações: Pastor, pastora, conselheiro ou igreja que cuida bem de famílias? Indique na Vizinhança, em Fé e religião.

Do livro Entre a Fralda e a Bíblia, capítulo 10.$t$, versiculo = $t$Não saia da boca de vocês nenhuma palavra torpe, mas apenas a que for útil para edificar os outros, conforme a necessidade, para que conceda graça aos que a ouvem.$t$, referencia = $t$Efésios 4:29 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-01-13 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$O recado de Paulo para pais irritados ☕$t$, titulo = $t$Disciplina é reforma de casa, não demolição$t$, texto = $t$Paulo escreveu a pais de uma cultura dura, em que o pai podia quase tudo. E pediu um freio: não provocar os filhos à ira, mas criá-los com formação e conversa.

O livro destaca três ideias das palavras gregas: não irritar nem desanimar (ordens contraditórias e comparações que acumulam raiva até a criança perder o ânimo de tentar); nutrir e formar (disciplina não é descarga emocional dos adultos nem humilhação pública); e conversar ao coração, de modo que o erro gere reparação. Derramou o suco? Ajuda a secar. Quebrou algo por raiva? Ajuda a consertar.

🏠 Tarefa da semana: a regra das duas frases. Ao corrigir, respire fundo três vezes e use no máximo duas frases curtas: uma sobre o fato ("Você jogou o brinquedo") e outra sobre a reparação ("Vamos pegar e guardar"). Corrigir demais costuma ensinar de menos.

Para todo mundo participar:
• Mãe ou pai solo? Duas frases curtas funcionam ainda melhor quando o cansaço é só seu.
• Ainda sem filhos? Treine as duas frases (fato e reparação) na próxima vez que alguém te irritar.
• Filhos grandes ou netos? Use as duas frases também com adultos: cai bem em qualquer idade.
Depois, conte nos comentários como foi.

💬 Conversa da semana: A regra das duas frases é difícil! Você já testou? Qual foi a sua dificuldade (ou a sua vitória)?

📍 Indicações: Pediatra do comportamento, psiquiatra infantil ou orientador de pais que você confia? Indique na Vizinhança, em Saúde.

Do livro Entre a Fralda e a Bíblia, capítulo 16.$t$, versiculo = $t$Pais, não irritem seus filhos, para que não desanimem.$t$, referencia = $t$Colossenses 3:21 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-01-20 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Seu filho está olhando ☕$t$, titulo = $t$A primeira Bíblia que seu filho vai ler é a sua coerência$t$, texto = $t$Qualquer pai que já ouviu o filho de três anos repetir, em pleno culto em silêncio, uma reclamação dita no trânsito sabe: as crianças têm uma câmera gravando em alta definição o tempo todo.

Se dizemos "Deus provê", mas vivemos em desespero. Se falamos de perdão, mas nunca pedimos desculpa. Ele aprende o que vê, não o que ouve. A primeira Bíblia que seu filho vai ler é a coerência da sua vida dentro de casa.

🏠 Tarefa da semana: auditoria de espelho. Anote três atitudes suas desta semana que você ficaria feliz de ver seu filho repetindo quando adulto, e uma que precisa ser corrigida amanhã mesmo.

Para todo mundo participar:
• Mãe ou pai solo? Anote uma atitude sua que você quer ver repetida, e comemore: você está dando um bom exemplo.
• Ainda sem filhos? Pense em quem te criou e anote uma atitude que você quer repetir e outra que decidiu interromper.
• Filhos grandes ou netos? Conte hoje a uma criança da família uma história em que você errou e consertou.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual hábito seu o seu filho já copiou (um bom ou um engraçado)? Conte a história.

📍 Indicações: Atividade, escola, esporte ou projeto que reforça bons valores nas crianças? Indique na Vizinhança, em Educação ou Esporte.

Do livro Entre a Fralda e a Bíblia, capítulo 18.$t$, versiculo = $t$Ponham em prática tudo o que vocês aprenderam, receberam, ouviram e viram em mim.$t$, referencia = $t$Filipenses 4:9 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-01-27 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Você pode formar seu filho, mas não pode salvá-lo ☕$t$, titulo = $t$Você pode formar, mas não pode salvar (e isso é um alívio)$t$, texto = $t$Deus cria. Os pais formam. Somente Deus salva.

Pais têm uma responsabilidade diária e pesada, mas não têm soberania sobre o coração dos filhos. Isso não é desculpa para largar a enxada. É o que dá coragem para plantar com alegria e dormir sem desespero. E se hoje você tem um filho distante da fé, olhe para o pai de Lucas 15: ele não trancou a porta nem preparou um discurso de "eu avisei". Ficou olhando para a estrada, pronto para correr e abraçar.

🏠 Tarefa da semana: a entrega no travesseiro. Depois que seus filhos dormirem, olhe para eles por trinta segundos e ore: "Senhor, fiz o que pude hoje e errei no que sou limitado. Entrego a vida deles nas tuas mãos, pois tu os amas ainda mais do que eu." Depois, vá dormir em paz.

Para todo mundo participar:
• Mãe ou pai solo? Faça a oração do travesseiro: você não carrega isso sozinha ou sozinho.
• Ainda sem filhos? Ore por uma criança da sua vida (sobrinho, afilhado, filho de amigos).
• Filhos grandes ou netos? Ore trinta segundos por cada um e entregue: o resto é com Deus.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Como você ora pelos seus filhos, e quem ora com você? Compartilhe um pedido para a gente orar junto.

📍 Indicações: Grupo de oração de pais, ministério da igreja ou rede de apoio que te sustenta? Indique na Vizinhança, em Fé e religião.

Do livro Entre a Fralda e a Bíblia, capítulo 19.$t$, versiculo = $t$Eu plantei, Apolo regou, mas foi Deus quem fez crescer.$t$, referencia = $t$1 Coríntios 3:6 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-02-03 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Dois filhos, duas pessoas ☕$t$, titulo = $t$Dois filhos, duas pessoas (e o adulto que precisa dormir)$t$, texto = $t$Igualdade em casa não é dar o mesmo brinquedo para todos. É dar a cada filho a atenção individual de que ele precisa. Na Bíblia, o favoritismo de Isaque, Rebeca e Jacó produziu décadas de rivalidade entre irmãos.

E às três da manhã, quando a mamadeira acaba e a paciência evapora, lembre do profeta Elias, exausto, debaixo de um zimbro: antes de qualquer lição espiritual, Deus mandou um anjo dizer "Levanta-te e come" e deixou o homem dormir (1 Reis 19:5-6). Às vezes, o ato mais espiritual de um pai exausto é dividir o turno com o cônjuge e tirar um cochilo.

🏠 Tarefa da semana: o cartão da pausa. Combine uma palavra-código com seu cônjuge para os momentos de exaustão ("Estou no limite, assume por dez minutos"). Troquem o turno sem culpa.

Para todo mundo participar:
• Mãe ou pai solo? Peça a uma pessoa de confiança (avó, amiga, vizinha) para cobrir dez minutos, e descanse sem culpa.
• Ainda sem filhos? Ofereça dez minutos de cobertura a pais cansados que você conhece.
• Filhos grandes ou netos? Ofereça-se para ficar com os pequenos por uma tarde e deixe os pais dormirem.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Como você dá atenção individual a cada filho? Qual encontro "só nós dois" funcionou melhor?

📍 Indicações: Lugar bom para um passeio só com um filho, ou uma babá, creche ou pessoa de confiança que te dá fôlego para descansar? Indique na Vizinhança.

Do livro Entre a Fralda e a Bíblia, capítulo 23.$t$, versiculo = null, referencia = $t$Gênesis 25 e 37; 1 Reis 19:5-6$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-02-10 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$O jeito como marido e mulher se tratam também educa ☕$t$, titulo = $t$A criança aprende o que é amor antes de ler um livro sobre o tema$t$, texto = $t$Quando o filho vê o pai servir a mãe com ternura, e a mãe respeitar o pai mesmo na divergência, ele aprende o que é amor muito antes de ler qualquer livro sobre isso.

E se você cria seu filho sozinho ou sozinha, o livro lembra que Deus se apresenta como "Pai dos órfãos e juiz das viúvas" (Salmo 68:5). A forma digna como você trata as pessoas ao redor e protege seu filho dos conflitos de adultos ensina a mesma graça.

🏠 Tarefa da semana: elogio à mesa. Diga hoje, na frente das crianças, uma qualidade que você admira no seu cônjuge (ou em alguém da rede de apoio que ajuda a cuidar da família).

Para todo mundo participar:
• Mãe ou pai solo? Elogie, diante das crianças, alguém da sua rede de apoio que ajuda a cuidar.
• Ainda sem filhos? Elogie seu cônjuge ou uma pessoa querida na frente de outras: quem vê aprende o que é amor.
• Filhos grandes ou netos? Elogie, diante das crianças, o casal que cuida delas.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual foi o elogio, ou o gesto, que mais surpreendeu o seu cônjuge (ou alguém que ajuda a cuidar da sua família)?

📍 Indicações: Terapeuta de casal, pastor de casais, retiro, igreja com ministério de casais ou restaurante bom para um jantar a dois? Indique na Vizinhança.

Do livro Entre a Fralda e a Bíblia, capítulo 30.$t$, versiculo = $t$Sujeitem-se uns aos outros, por temor a Cristo.$t$, referencia = $t$Efésios 5:21 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-02-17 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Não ligue para a bagunça (nem venda uma vida perfeita) ☕$t$, titulo = $t$A louça continua lá amanhã; a infância passa depressa$t$, texto = $t$Casa impecável e silenciosa o tempo todo costuma ser casa sem vida. Provérbios 14:4 parece escrito por um pai de três crianças: sem bois, o estábulo fica limpo, mas é a força do boi que traz a colheita.

Também não tente vender aos filhos a ilusão da família perfeita das redes sociais. O problema para a criança não é ver os pais discordarem com respeito, mas presenciar conflitos hostis sem reconciliação. Quando vocês pedem perdão um ao outro e aos filhos no café da manhã, ensinam que o amor sabe consertar o que quebrou.

🏠 Tarefa da semana: brincar antes da louça. Hoje à noite, deixe a pia esperar dez minutos enquanto você senta no chão para brincar com seu filho.

Para todo mundo participar:
• Mãe ou pai solo? Deixe a pia esperar dez minutos. Você também merece uma infância que passa depressa ao lado deles.
• Ainda sem filhos? Deixe a louça esperar dez minutos e telefone a alguém que você ama.
• Filhos grandes ou netos? Sentem no chão com os netos por dez minutos.
Depois, conte nos comentários como foi.

💬 Conversa da semana: Qual é a bagunça mais bonita que existe na sua casa hoje? Pode contar (ou mostrar!).

📍 Indicações: Lugar onde criança pode se sujar à vontade (parque, fazendinha, ateliê, quintal) ou ajuda de confiança para a casa? Indique na Vizinhança, em Lazer ou Casa.

Do livro Entre a Fralda e a Bíblia, capítulo 27.$t$, versiculo = $t$O Pai celestial sabe que vocês precisam delas.$t$, referencia = $t$Mateus 6:32 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-02-24 20:30:00-03'::timestamptz and status = 'programado';
update public.email_envios set assunto = $t$Um dia a casa vai ficar quieta ☕$t$, titulo = $t$Que geração estamos formando?$t$, texto = $t$O objetivo dos pais não é se tornarem indispensáveis para sempre, mas tornarem-se desnecessários na supervisão diária e profundamente queridos por toda a vida.

Um dia a casa ficará silenciosa. Sobrarão fotografias, quartos arrumados e lembranças. Nesse dia, não precisaremos dizer "criamos filhos perfeitos". Bastará olhar para trás e saber: estivemos presentes, conhecemos cada um pelo nome, abençoamos em vez de rotular, pedimos perdão quando erramos, preservamos o que era bom, interrompemos o que feria e apontamos para Cristo.

Deus cria. Os pais formam. Somente Deus salva.

🏠 Tarefa da semana: escreva uma carta à mão para cada filho, contando o que você admira nele hoje e as suas orações pelo futuro dele, para ser aberta aos dezoito anos ou quando formar a própria família.

Para todo mundo participar:
• Mãe ou pai solo? Escreva a carta: ela será o abraço que ele ou ela vai abrir daqui a dezoito anos.
• Ainda sem filhos? Escreva uma carta ao futuro: para o filho que vier, para um sobrinho ou para você daqui a dez anos.
• Filhos grandes ou netos? Escreva a carta a quem você ama e entregue em mãos.
Depois, conte nos comentários como foi.

💬 Conversa da semana: O que você escreveria na carta para os seus filhos abrirem aos dezoito anos? Compartilhe um trechinho.

📍 Indicações: Igreja, projeto ou mentor que forma bem os jovens? Indique na Vizinhança, em Educação ou Fé e religião.

Do livro Entre a Fralda e a Bíblia, capítulo 33.$t$, versiculo = $t$Como flechas na mão do guerreiro são os filhos nascidos na juventude.$t$, referencia = $t$Salmos 127:4 (NVI)$t$, botao = 'Participar da conversa', publicar = true
  where quando = '2027-03-03 20:30:00-03'::timestamptz and status = 'programado';

select to_char(quando at time zone 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI') as quando, publicar, status, left(titulo, 50) as titulo from public.email_envios order by email_envios.quando limit 15;
