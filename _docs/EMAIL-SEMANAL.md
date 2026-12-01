# E-mail semanal da comunidade (toda quarta, 20h30)

13 envios, de 9/12/2026 a 3/3/2027. Cada e-mail traz o título, o texto, um versículo (NVI) e um botão que leva ao livro em A Casa.
Os textos estão em **Painel > E-mails** (editáveis antes de cada envio). Quem não quiser mais receber toca em "sair da lista" no próprio e-mail,
ou desliga no menu da conta. Ninguém recebe duas vezes e nenhum envio atrasado sai de uma vez (passou de 12 h do horário, vira "perdido").

## O que precisa ser ligado fora do site (uma vez)
1. **Conta no Resend** (resend.com, plano grátis: 100 e-mails por dia e 3.000 por mês). Se a comunidade passar de 100 pessoas, é preciso o plano pago (cerca de US$ 20 por mês) ou dividir o envio em dias.
2. **Verificar o domínio `cafegracaefralda.com.br` no Resend**: ele mostra 3 ou 4 registros (SPF, DKIM e, se quiser, DMARC) para criar no Registro.br (DNS). Sem isso os e-mails caem no spam ou nem saem.
3. **Chave da API**: criar no Resend e cadastrar no Supabase em Edge Functions > Secrets, com o nome `RESEND_API_KEY`. A chave NUNCA vai para o chat nem para o código. Opcional: `EMAIL_DE` = `Café, Graça & Fralda <ola@cafegracaefralda.com.br>`.
4. **Publicar a função**: Supabase > Edge Functions > Deploy a new function, nome `enviar-semanal`, colar o conteúdo de `_docs/edge/enviar-semanal.ts`. Em Settings da função, desligar **Verify JWT** (ela se protege sozinha: só envia o que está programado para agora; o teste exige administrador).
5. **Rodar o v29** (programação) e, depois da função publicada, o **v30** (agendador de 15 em 15 minutos).
6. **Testar**: em Painel > E-mails, "Enviar teste para mim". Chega no seu e-mail de administrador.

## Observações
- Só recebem pessoas com e-mail confirmado (quem entrou pelo Google ou pelo código por e-mail).
- Sem o passo 2 (domínio verificado) o Resend só deixa enviar para o e-mail do dono da conta.
