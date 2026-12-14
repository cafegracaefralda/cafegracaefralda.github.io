// Login com Google (Supabase Auth) e menu da conta.
var auth = { user: null, admin: false, ready: false, listeners: [] };
auth.on = function(fn){ auth.listeners.push(fn); };
auth.name = function(){ var u = auth.user; return auth.apelido ? auth.apelido : u ? (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || (u.email || "").split("@")[0] : ""; };
function emitAuth(){ applyAuthUI(); auth.listeners.forEach(function(fn){ try { fn(auth); } catch(e){ console.error(e); } }); }

function applyAuthUI(){
  var inn = !!auth.user;
  $$('[data-auth="in"]').forEach(function(e){ e.hidden = !inn; });
  $$('[data-auth="out"]').forEach(function(e){ e.hidden = inn; });
  $("acctAvatar").textContent = initial(auth.name()); if (typeof avTag === "function") avTag($("acctAvatar"), auth.user ? auth.user.id : "");
  $("acctName").textContent = firstName(auth.name());
  $("menuName").textContent = auth.name();
  $("menuEmail").textContent = auth.user ? auth.user.email || "" : "";
  $("menuPainel").hidden = !auth.admin; $("menuPublicar").hidden = !auth.admin; $("homePublicar").hidden = !auth.admin;
  if (!inn) $("acctMenu").hidden = true;
  var wall = $("loginWall"); wall.classList.remove("boot"); wall.hidden = inn || !sb || (MODO === "site" && !auth.convite);
  document.body.classList.toggle("wall-on", !wall.hidden);
  var gates = [["feedGate", "feedApp"], ["lazerGate", "lazerApp"], ["dmGate", "dmApp"]];
  gates.forEach(function(g){ $(g[0]).hidden = inn; $(g[1]).hidden = !inn; });
}

auth.signIn = function(){
  if (!sb) { toast("O login não está disponível agora. Fale comigo no WhatsApp."); return; }
  lsSet("cgf-after", !location.hash || location.hash === "#inicio" ? (MODO === "site" ? "#inicio" : "#mesa") : location.hash);
  sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + location.pathname }
  }).then(function(r){ if (r && r.error) toast("Não foi possível entrar com o Google agora."); });
};
$("lwGoogle").addEventListener("click", auth.signIn);
// Entrar por e-mail com CÓDIGO (6 a 8 números, conforme o Supabase) (sem senha e sem link para abrir em outro navegador)
var lwMail = "";
function lwEnviaCodigo(){
  var st = $("lwStatus"), m = lwMail || val("lw-mail").toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) return setStatus(st, "Digite um e-mail válido.", "err");
  lwMail = m; $("lwSend").disabled = true; $("lwCodeNovo").disabled = true; setStatus(st, "Enviando…");
  sb.auth.signInWithOtp({ email: m, options: { emailRedirectTo: location.origin + location.pathname } }).then(function(r){
    $("lwSend").disabled = false; $("lwCodeNovo").disabled = false;
    if (r && r.error) return setStatus(st, /rate|seconds|many/i.test(String(r.error.message || "")) ? "Espere um minutinho e peça o código de novo." : "Não foi possível enviar agora. Tente de novo ou entre com o Google.", "err");
    $("lwForm").hidden = true; $("lwCodeForm").hidden = false; $("lwCodeDica").textContent = "Enviamos um código para " + m + ". Digite aqui (olhe também no spam).";
    $("lw-code").value = ""; $("lw-code").focus(); setStatus(st, "", "");
  });
}
$("lwForm").addEventListener("submit", function(e){ e.preventDefault(); lwMail = ""; lwEnviaCodigo(); });
$("lwCodeNovo").addEventListener("click", function(){ lwEnviaCodigo(); });
$("lwCodeForm").addEventListener("submit", function(e){
  e.preventDefault(); var st = $("lwStatus"), c = $("lw-code").value.replace(/\D/g, "");
  if (c.length < 6) return setStatus(st, "Digite o código que chegou no e-mail.", "err");
  $("lwCodeGo").disabled = true; setStatus(st, "Entrando…");
  sb.auth.verifyOtp({ email: lwMail, token: c, type: "email" }).then(function(r){
    $("lwCodeGo").disabled = false;
    if (r && r.error) return setStatus(st, "Código incorreto ou vencido. Confira ou peça outro.", "err");
    lsSet("cgf-after", !location.hash || location.hash === "#inicio" ? (MODO === "site" ? "#inicio" : "#mesa") : location.hash); setStatus(st, "", "");
  });
});
auth.signOut = function(){ if (sb) sb.auth.signOut(); };

function setSession(session){
  auth.user = session && session.user ? session.user : null;
  if (!auth.user) auth.apelido = "";
  auth.admin = false; auth.vip = false; auth.parceiro = null;
  var primeira = !auth.ready;
  auth.ready = true;
  if (primeira && auth.user && !location.hash) { history.replaceState(null, "", MODO === "site" ? "#inicio" : "#mesa"); if (typeof renderRoute === "function") renderRoute(); }
  emitAuth();
  if (auth.user && sb) {
    sb.rpc("eh_admin").then(function(r){ auth.admin = !!(r && r.data === true); emitAuth(); });
    sb.rpc("parceiro_vincular").then(function(r){ auth.parceiro = r && !r.error && r.data && r.data[0] ? r.data[0] : null; if (auth.parceiro && typeof parcRegistra === "function") parcRegistra(auth.parceiro); emitAuth(); });
    sb.rpc("eh_vip").then(function(r){ auth.vip = !!(r && r.data === true) || auth.admin === true; emitAuth(); });
  }
}

$$(".js-login, #loginBtn").forEach(function(b){ b.addEventListener("click", auth.signIn); });
$("acctBtn").addEventListener("click", function(e){ e.stopPropagation(); var m = $("acctMenu"); m.hidden = !m.hidden; $("acctBtn").setAttribute("aria-expanded", !m.hidden); });
document.addEventListener("click", function(e){ if (!$("acctMenu").hidden && !$("acctMenu").contains(e.target)) $("acctMenu").hidden = true; });
$("acctMenu").addEventListener("click", function(){ $("acctMenu").hidden = true; });
$("menuOut").addEventListener("click", function(){ auth.signOut(); go("inicio"); });

if (sb) {
  // Não chame o Supabase de dentro desta função: adie com setTimeout para evitar travar o login.
  sb.auth.onAuthStateChange(function(event, session){
    setTimeout(function(){
      setSession(session);
      if (event === "SIGNED_IN") {
        if (/[?&](code|error)=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash);
        var after = lsGet("cgf-after");
        if (after) { lsSet("cgf-after", ""); if (after !== location.hash) location.hash = after; }
      }
    }, 0);
  });
  sb.auth.getSession().then(function(r){ if (!auth.ready) setSession(r && r.data ? r.data.session : null); });
} else {
  auth.ready = true;
  emitAuth();
}


// ----- Entrada fácil -----
// "Google com um toque": quem já está com a conta Google no aparelho entra sem digitar nada (e sem senha). Precisa do ID de cliente do Google (público).
var GOOGLE_CLIENT_ID = "";   // preenchido com o ID de cliente do Google (termina em .apps.googleusercontent.com)
function sha256hex(txt){ return crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)).then(function(b){ return Array.prototype.map.call(new Uint8Array(b), function(x){ return ("0" + x.toString(16)).slice(-2); }).join(""); }); }
var oneTap = { pronto: false };
function oneTapIniciar(){
  if (!GOOGLE_CLIENT_ID || !sb || auth.user || oneTap.pronto || !window.crypto || !crypto.subtle) return;
  oneTap.pronto = true;
  var sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true;
  sc.onload = function(){
    try {
      var cru = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function(x){ return ("0" + x.toString(16)).slice(-2); }).join("");
      sha256hex(cru).then(function(hash){
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID, nonce: hash, auto_select: true, cancel_on_tap_outside: false, use_fedcm_for_prompt: true, itp_support: true,
          callback: function(resp){
            if (!resp || !resp.credential) return;
            lsSet("cgf-after", !location.hash || location.hash === "#inicio" ? (MODO === "site" ? "#inicio" : "#mesa") : location.hash);
            sb.auth.signInWithIdToken({ provider: "google", token: resp.credential, nonce: cru }).then(function(r){ if (r && r.error) toast("Não foi possível entrar agora. Use o botão Entrar com o Google."); });
          }
        });
        google.accounts.id.prompt();
      });
    } catch(e){ oneTap.pronto = false; }
  };
  document.head.appendChild(sc);
}
auth.on(function(){ if (!auth.user && auth.ready) oneTapIniciar(); });

// Voltar para o app (celular acordando, aba reaberta): renova a sessão na hora, para ninguém ter que entrar de novo
function renovaSessao(){ if (!sb || !auth.user) return; sb.auth.getSession().then(function(r){ if (r && r.data && r.data.session && r.data.session.expires_at && r.data.session.expires_at * 1000 - Date.now() < 10 * 60000) sb.auth.refreshSession(); }); }
document.addEventListener("visibilitychange", function(){ if (document.visibilityState === "visible") renovaSessao(); });
window.addEventListener("pageshow", renovaSessao);
window.addEventListener("online", renovaSessao);

// Site tradicional: o convite para entrar (e receber o devocional por e-mail) aparece uma vez; "Agora não" deixa ver o site sem login.
auth.convite = false;
(function(){
  if (typeof MODO === "undefined" || MODO !== "site") return;
  var visto = false; try { visto = localStorage.getItem("cgf-convite") === "1"; } catch(e){}
  auth.convite = !visto;
  var skip = $("lwSkip");
  function fechar(){ auth.convite = false; try { localStorage.setItem("cgf-convite", "1"); } catch(e){} applyAuthUI(); }
  if (skip) skip.addEventListener("click", fechar);
  Array.prototype.forEach.call(document.querySelectorAll("[data-convite]"), function(b){ b.addEventListener("click", function(){ auth.convite = true; applyAuthUI(); }); });
})();
