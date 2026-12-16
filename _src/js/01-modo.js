// Modo de exibição: "site" (padrão: menu no topo e seções) ou "app" (barra embaixo, estilo aplicativo).
// A versão app está guardada: para ver ou usar, abra o endereço com ?modo=app (volta com ?modo=site). Para mudar o padrão, troque MODO_PADRAO.
var MODO_PADRAO = "site";
var MODO = MODO_PADRAO;
try {
  var qm = /[?&]modo=(app|site)\b/.exec(location.search);
  if (qm) localStorage.setItem("cgf-modo", qm[1]);
  MODO = localStorage.getItem("cgf-modo") || MODO_PADRAO;
} catch(e){}
if (MODO !== "app" && MODO !== "site") MODO = MODO_PADRAO;
document.body.classList.add("modo-" + MODO);
if (MODO === "site") {   // no site, o menu fica dentro do cabeçalho
  (function(){ var nv = document.getElementById("nav"), tw = document.querySelector(".top .wrap"), ta = document.querySelector(".top-actions"); if (nv && tw && ta) tw.insertBefore(nv, ta); })();
}
// botões que rolam até uma seção da página
Array.prototype.forEach.call(document.querySelectorAll("[data-rola]"), function(b){ b.addEventListener("click", function(){ var el = document.getElementById(b.getAttribute("data-rola")); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }); });
// No site, Mesa Grande e Mensagens ficam fora do menu (o código continua guardado para o modo app)
if (MODO === "site") {
  // nomes do menu no site: claros e autoexplicativos
  (function(){ var r = { "#inicio": "Início", "#indicacoes": "Comunidade" }; Array.prototype.forEach.call(document.querySelectorAll("#nav a[data-tab]"), function(a){ var t = r[a.getAttribute("href")], sp = a.querySelector("span"); if (t && sp) sp.textContent = t; }); })();
  // Devocionais e O Livro: rolam até a seção na página inicial
  Array.prototype.forEach.call(document.querySelectorAll("[data-rola-nav]"), function(a){ a.addEventListener("click", function(e){ e.preventDefault(); var id = a.getAttribute("data-rola-nav"), go = function(){ var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }; if (typeof setMenu === "function") setMenu(false); if (/^#(inicio)?$/.test(location.hash) || !location.hash) go(); else { location.hash = "#inicio"; setTimeout(go, 450); } }); });
  Array.prototype.forEach.call(document.querySelectorAll('#nav a[href="#mesa"],#nav a[href="#mensagens"],#nav a[href="#parceiros"],#nav #navAnunciar,#nav .nav-admin,#tabbar a'), function(a){ a.hidden = true; a.style.display = "none"; });
  // Site tradicional: só Início (livro + postagem da semana) e Vizinhança. O resto fica guardado (volta com ?modo=app).
  var fora = function(){ var hs = location.hash; if (hs && !/^#(inicio|indicacoes|pub|painel)(\/|$)/.test(hs)) location.replace("#inicio"); };
  window.addEventListener("hashchange", fora); fora();
}
// Início (site): "Indicar um profissional" abre a Vizinhança já com o seletor de assunto
Array.prototype.forEach.call(document.querySelectorAll("[data-viz-indicar]"), function(a){ a.addEventListener("click", function(){ setTimeout(function(){ var n = document.getElementById("vizNova"); if (n) n.click(); }, 450); }); });
// Site: o formulário de publicar fica escondido; a administração abre pelo menu da conta > "Publicar na Casa"
(function(){ if (MODO !== "site") return; var mp = document.getElementById("menuPublicar"); if (!mp) return;
  mp.addEventListener("click", function(e){ e.preventDefault(); document.body.classList.add("pub-on"); var m = document.getElementById("acctMenu"); if (m) m.hidden = true; if (typeof casaAbrir === "function") casaAbrir(); }); })();
