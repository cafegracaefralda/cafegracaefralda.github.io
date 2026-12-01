// E-mail semanal: sair da lista pelo link do e-mail (#emails/<código>, funciona sem entrar) e ligar/desligar no menu da conta.
var emTok = "";
var emDlg = $("emailsDlg");
function emRotulo(on){ var b = $("menuEmails"); b.textContent = "E-mail semanal: " + (on ? "ligado" : "desligado"); b.setAttribute("aria-pressed", on); }
function emSair(tok){
  if (!sb) return;
  sb.rpc("emails_sair", { p_token: tok }).then(function(r){
    emTok = tok; $("emailsTitulo").textContent = "E-mail semanal";
    $("emailsTexto").textContent = r && !r.error && r.data ? "Pronto, você não vai mais receber os e-mails semanais da comunidade." : "Não encontramos este pedido. O link pode estar incompleto.";
    $("emailsVoltar").hidden = !(r && !r.error && r.data); if (!emDlg.open) emDlg.showModal();
  });
}
function emRota(){ var m = /^#emails\/([0-9a-f-]{36})/i.exec(location.hash); if (m) emSair(m[1]); }
$("emailsVoltar").addEventListener("click", function(){
  sb.rpc("emails_voltar", { p_token: emTok }).then(function(){ $("emailsTexto").textContent = "Combinado! Você volta a receber o e-mail semanal."; $("emailsVoltar").hidden = true; });
});
$("emailsFechar").addEventListener("click", function(){ emDlg.close(); if (/^#emails\//.test(location.hash)) { history.replaceState(null, "", "#inicio"); if (typeof renderRoute === "function") renderRoute(); } });
window.addEventListener("hashchange", emRota);
setTimeout(emRota, 400);
// menu da conta
auth.on(function(){
  if (!auth.user || !sb) return;
  sb.rpc("emails_estado").then(function(r){ if (r && !r.error && typeof r.data === "boolean") emRotulo(r.data); });
});
$("menuEmails").addEventListener("click", function(e){
  e.stopPropagation(); var novo = $("menuEmails").getAttribute("aria-pressed") !== "true";
  sb.rpc("emails_definir", { p_receber: novo }).then(function(r){ if (r && r.error) return toast("Não foi possível mudar agora."); emRotulo(novo); toast(novo ? "Você voltou a receber o e-mail semanal." : "Você não vai mais receber o e-mail semanal."); });
});
