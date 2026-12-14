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
  Array.prototype.forEach.call(document.querySelectorAll('#nav a[href="#mesa"],#nav a[href="#mensagens"],#tabbar a[href="#mesa"],#tabbar a[href="#mensagens"]'), function(a){ a.hidden = true; a.style.display = "none"; });
  var fora = function(){ if (/^#(mesa|mensagens|privado)(\/|$)/.test(location.hash)) location.replace("#inicio"); };
  window.addEventListener("hashchange", fora); fora();
}
