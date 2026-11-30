// Fotos do post: carrossel (deslizar) e, ao tocar numa foto, ela abre inteira num visualizador. Toque duplo curte.
var lb = { srcs: [], i: 0, x0: null };
function lbMostrar(){
  $("lbImg").src = lb.srcs[lb.i]; $("lbCount").textContent = lb.srcs.length > 1 ? (lb.i + 1) + " / " + lb.srcs.length : "";
  $("lbPrev").hidden = lb.i === 0; $("lbNext").hidden = lb.i >= lb.srcs.length - 1;
}
function lbAbrir(srcs, i){ lb.srcs = srcs.filter(Boolean); if (!lb.srcs.length) return; lb.i = Math.min(i, lb.srcs.length - 1); lbMostrar(); if (!$("lbDlg").open) $("lbDlg").showModal(); }
function lbIr(d){ var n = lb.i + d; if (n < 0 || n >= lb.srcs.length) return; lb.i = n; lbMostrar(); }
$("lbClose").addEventListener("click", function(){ $("lbDlg").close(); });
$("lbPrev").addEventListener("click", function(){ lbIr(-1); });
$("lbNext").addEventListener("click", function(){ lbIr(1); });
$("lbDlg").addEventListener("click", function(e){ if (e.target === $("lbDlg")) $("lbDlg").close(); });
$("lbDlg").addEventListener("keydown", function(e){ if (e.key === "ArrowLeft") lbIr(-1); if (e.key === "ArrowRight") lbIr(1); });
$("lbDlg").addEventListener("touchstart", function(e){ lb.x0 = e.touches[0].clientX; }, { passive: true });
$("lbDlg").addEventListener("touchend", function(e){ if (lb.x0 == null) return; var dx = e.changedTouches[0].clientX - lb.x0; lb.x0 = null; if (Math.abs(dx) > 50) lbIr(dx < 0 ? 1 : -1); });

function galeria(srcs, alt, onDouble){
  var n = srcs.length, wrap = h("div", "gal" + (n > 1 ? " multi" : "")), track = h("div", "gal-track"), heart = h("span", "post-heart"), tap = 0, timer = null;
  heart.appendChild(icon("i-heart"));
  srcs.forEach(function(src, k){
    var im = h("img", "post-img"); im.alt = alt + (n > 1 ? " " + (k + 1) + " de " + n : ""); im.loading = "lazy"; im.draggable = false;
    if (src) im.src = src; else im.hidden = true;
    im.addEventListener("error", function(){ im.classList.add("erro"); if (!wrap.querySelector(".gal-erro")) wrap.appendChild(h("span", "gal-erro", "Não foi possível carregar a foto.")); });
    im.addEventListener("click", function(){
      var agora = Date.now();
      if (onDouble && agora - tap < 300) { clearTimeout(timer); tap = 0; heart.classList.remove("pop"); void heart.offsetWidth; heart.classList.add("pop"); onDouble(); return; }
      tap = agora; clearTimeout(timer); timer = setTimeout(function(){ lbAbrir(srcs, k); }, onDouble ? 280 : 0);
    });
    track.appendChild(im);
  });
  wrap.append(track, heart);
  if (n > 1) {
    var cnt = h("span", "gal-count", "1/" + n), dots = h("div", "gal-dots"), ds = [];
    for (var k = 0; k < n; k++) { var d = h("i", k === 0 ? "on" : null); ds.push(d); dots.appendChild(d); }
    var prev = h("button", "gal-nav prev", "‹"), next = h("button", "gal-nav next", "›");
    prev.type = next.type = "button"; prev.setAttribute("aria-label", "Foto anterior"); next.setAttribute("aria-label", "Próxima foto");
    function ir(d2){ track.scrollBy({ left: d2 * track.clientWidth, behavior: "smooth" }); }
    prev.addEventListener("click", function(e){ e.stopPropagation(); ir(-1); }); next.addEventListener("click", function(e){ e.stopPropagation(); ir(1); });
    track.addEventListener("scroll", function(){
      var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); cnt.textContent = (i + 1) + "/" + n;
      ds.forEach(function(x, j){ x.className = j === i ? "on" : ""; }); prev.hidden = i === 0; next.hidden = i >= n - 1;
    }, { passive: true });
    prev.hidden = true;
    wrap.append(cnt, prev, next, dots);
  }
  return wrap;
}

// Vídeo: sobe qualquer vídeo, rápido e sem comprimir. O único limite é o do servidor (50 MB por arquivo): se passar, o aviso diz
// quantos segundos cabem nessa qualidade. Em geral: 1080p ~ 40 s, 4K ~ 8 a 15 s (depende do aparelho).
var VIDEO_LIMITE_MB = 49;
function videoCheck(file, maxS){
  return new Promise(function(resolve){
    var tipo = String(file.type || "").toLowerCase(), nome = String(file.name || "");
    var ehVideo = /^video\//.test(tipo) || /\.(mp4|m4v|mov|webm|3gp|3g2|mkv|avi|mpg|mpeg|hevc|ts)$/i.test(nome);
    if (!ehVideo) return resolve({ erro: "Escolha um arquivo de vídeo." });
    var ext = /webm/.test(tipo) || /\.webm$/i.test(nome) ? "webm" : /quicktime/.test(tipo) || /\.mov$/i.test(nome) ? "mov" : "mp4";
    var ok = { ok: true, ext: ext, tipo: ext === "mov" ? "video/quicktime" : ext === "webm" ? "video/webm" : "video/mp4", segundos: 0 };
    var mb = file.size / 1048576;
    if (mb <= VIDEO_LIMITE_MB && !maxS) return resolve(ok);
    var v = document.createElement("video"), url = URL.createObjectURL(file), fim = false;
    function sai(d){
      if (fim) return; fim = true; URL.revokeObjectURL(url);
      if (mb <= VIDEO_LIMITE_MB) return resolve(maxS && isFinite(d) && d > maxS + 0.5 ? { erro: "O vídeo do story pode ter até " + maxS + " segundos (este tem " + Math.round(d) + "). Corte e tente de novo." } : ok);
      var cabe = isFinite(d) && d > 0 ? Math.max(1, Math.floor(d * VIDEO_LIMITE_MB / mb)) : 0;
      resolve({ erro: "Este vídeo tem " + Math.round(mb) + " MB e o limite é 50 MB." + (cabe ? " Nessa qualidade cabem cerca de " + cabe + " segundos: corte e tente de novo." : " Corte o vídeo e tente de novo.") });
    }
    v.preload = "metadata"; v.muted = true; v.onloadedmetadata = function(){ sai(v.duration); }; v.onerror = function(){ sai(0); };
    setTimeout(function(){ sai(0); }, 3000); v.src = url;
  });
}
function videoEl(src, cls){
  var v = h("video", cls || "post-video"); v.controls = true; v.preload = "metadata"; v.setAttribute("playsinline", ""); if (src) v.src = src; return v;
}
