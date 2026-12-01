// Stories: fotos que somem em 24 horas. Só para quem entrou. Toque na pessoa para ver; "Seu story" para publicar.
var stories = { groups: [], urls: {}, cur: null, idx: 0, timer: null, file: null };
var storyInput = document.createElement("input"); storyInput.type = "file"; storyInput.accept = "image/*"; storyInput.hidden = true; document.body.appendChild(storyInput);
var STORY_MS = 5000;
var storyVideoIn = document.createElement("input"); storyVideoIn.type = "file"; storyVideoIn.accept = "video/mp4,video/webm,video/quicktime"; storyVideoIn.hidden = true; document.body.appendChild(storyVideoIn);

function groupStories(rows){
  var by = {}, order = [];
  rows.forEach(function(s){ if (!by[s.user_id]) { by[s.user_id] = { user_id: s.user_id, nome: s.nome, items: [] }; order.push(by[s.user_id]); } by[s.user_id].items.push(s); });
  order.forEach(function(g){ g.last = g.items[g.items.length - 1].criado_em; });
  order.sort(function(a, b){ return a.user_id === uid() ? -1 : b.user_id === uid() ? 1 : (a.last < b.last ? 1 : -1); });
  return order;
}
function storyMidia(s){ var o = s._orig || s; return { foto: o.foto, video: o.video, elementos: o.elementos || s.elementos }; }
function signStories(rows){
  var paths = []; rows.forEach(function(s){ var o = s._orig || s; [o.foto, o.video].forEach(function(f){ if (f && !stories.urls[f] && paths.indexOf(f) < 0) paths.push(f); }); });
  if (!paths.length || !sb) return Promise.resolve();
  return sb.storage.from("mural").createSignedUrls(paths, 3600).then(function(r){ (r.data || []).forEach(function(x){ if (x.signedUrl && x.path) stories.urls[x.path] = x.signedUrl; }); }, function(){});
}
function loadStories(){
  if (!sb || !auth.user) return;
  var base = "id,user_id,nome,foto,legenda,criado_em";
  function consulta(cols){ return sb.from("stories").select(cols).order("criado_em", { ascending: true }).limit(120); }
  consulta(base + ",video,elementos,origem").then(function(r){ return r.error ? consulta(base) : r; }).then(function(r){
    if (!r.data) return;
    var vivos = [], limite = Date.now() - 86400000, porId = {};
    r.data.forEach(function(x){
      if (new Date(x.criado_em).getTime() > limite) { vivos.push(x); porId[x.id] = x; }
      else if (x.user_id === uid()) { var arq = [x.foto, x.video].filter(Boolean); (arq.length ? sb.storage.from("mural").remove(arq) : Promise.resolve()).then(function(){ return sb.from("stories").delete().eq("id", x.id).then(function(){}); }); }
    });
    vivos.forEach(function(x){ if (x.origem && porId[x.origem]) x._orig = porId[x.origem]; });
    vivos = vivos.filter(function(x){ return x.foto || x.video || x._orig; });   // compartilhado cujo original saiu do ar não aparece
    signStories(vivos).then(function(){ stories.groups = groupStories(vivos); renderStories(); });
  });
}
function tile(label, letter, cls, onClick, badge, userId){
  var b = h("button", "person" + (cls ? " " + cls : "")); b.type = "button";
  var ring = h("span", "ring"), ini = h("span", null, letter); if (userId) avTag(ini, userId); ring.appendChild(ini);
  if (badge) ring.appendChild(h("i", "plus", "+"));
  b.append(ring, h("small", null, label)); b.addEventListener("click", onClick); return b;
}
function renderStories(){
  var row = $("storiesRow"); if (!row) return; row.innerHTML = "";
  var mine = stories.groups.filter(function(g){ return g.user_id === uid(); })[0];
  row.appendChild(tile("Seu story", initial(auth.name()), mine ? "" : "me", function(){ if (mine) openStory(mine); else storyEscolher(); }, true, uid()));
  stories.groups.forEach(function(g){
    if (g.user_id === uid()) return;
    row.appendChild(tile(g.nome || "Alguém", initial(g.nome), "", function(){ openStory(g); }, false, g.user_id));
  });

}

/* ---------- Novo story: escolhe a mídia e abre o editor ---------- */
var STORY_VIDEO_S = 25;   // vídeo de story: até 25 segundos, para todos
function storyEscolher(){
  $("storyEscVideoTx").textContent = "Vídeo (até " + STORY_VIDEO_S + " segundos)"; $("storyEscolha").showModal();
}
storyInput.addEventListener("change", function(){
  var f = storyInput.files && storyInput.files[0]; storyInput.value = ""; if (!f) return;
  shrinkPhoto(f).then(function(blob){ sedAbrir({ blob: blob, url: URL.createObjectURL(blob), kind: "foto" }); }, function(e){ if (e && e.message === "nsfw") return; toast("Não consegui usar essa foto."); });
});
storyVideoIn.addEventListener("change", function(){
  var f = storyVideoIn.files && storyVideoIn.files[0]; storyVideoIn.value = ""; if (!f) return;
  videoCheck(f, STORY_VIDEO_S).then(function(r){ if (r.erro) return toast(r.erro); sedAbrir({ blob: f, url: URL.createObjectURL(f), kind: "video", ext: r.ext, tipo: r.tipo }); });
});

/* ---------- Ver story (tela cheia no celular) ---------- */
function showStory(){
  var g = stories.cur, s = g.items[stories.idx], dlg = $("storyView");
  clearTimeout(stories.timer);
  var bars = $("storyBars"); bars.innerHTML = "";
  g.items.forEach(function(x, i){ var bar = h("span", "bar" + (i < stories.idx ? " done" : i === stories.idx ? " run" : "")); bar.appendChild(h("i")); bars.appendChild(bar); });
  $("storyAv").textContent = initial(g.nome); avTag($("storyAv"), g.user_id); $("storyNm").textContent = g.user_id === uid() ? "Você" : g.nome; $("storyTm").textContent = ago(s.criado_em);
  var md = storyMidia(s), vid = $("storyVid"), img = $("storyImg");
  if (md.video) { img.hidden = true; img.removeAttribute("src"); vid.hidden = false; vid.src = stories.urls[md.video] || ""; vid.currentTime = 0; }
  else { vid.hidden = true; vid.pause(); vid.removeAttribute("src"); img.hidden = false; img.src = stories.urls[md.foto] || ""; }
  var sv = $("svStage"); if (sv) sv.style.setProperty("--sbg", md.video || !stories.urls[md.foto] ? "none" : 'url("' + stories.urls[md.foto] + '")');   // fundo desfocado: a foto aparece inteira, sem cortar
  $("storyCapView").textContent = s.origem ? "↻ Compartilhado de um story" : (s.legenda || ""); $("storyCapView").hidden = !(s.origem || s.legenda);
  storyOverlay(s, md);
  var acts = $("storyActs"); acts.innerHTML = "";
  if (g.user_id === uid()) {
    var add = h("button", "btn btn-ghost btn-sm", "Adicionar outro"); add.type = "button"; add.addEventListener("click", function(){ closeStory(); storyEscolher(); });
    var del = h("button", "btn btn-ghost btn-sm", "Apagar"); del.type = "button";
    del.addEventListener("click", function(){ if (!confirm("Apagar este story?")) return; var arq = [s.foto, s.video].filter(Boolean); if (arq.length) sb.storage.from("mural").remove(arq); sb.from("stories").delete().eq("id", s.id).then(function(){ closeStory(); loadStories(); toast("Story apagado."); }); });
    acts.append(add, del);
  } else {
    var dmb = h("button", "btn btn-terra btn-sm", "Responder no privado"); dmb.type = "button"; dmb.addEventListener("click", function(){ closeStory(); openDm(g.user_id, g.nome); });
    acts.appendChild(dmb);
  }
  likeBtn(s, acts, g.user_id === uid());
  var av = h("button", "story-share"); av.type = "button"; av.setAttribute("aria-label", "Compartilhar story"); av.appendChild(icon("i-send"));
  av.addEventListener("click", function(){ pauseStory(true); storyCompartilhar(g, s); });
  acts.appendChild(av);
  var eu = (s.elementos || []).some(function(e){ return e.t === "mencao" && e.id === uid(); });
  if (eu && g.user_id !== uid() && !s.origem) {
    var rs = h("button", "btn btn-terra btn-sm", "Adicionar ao meu story"); rs.type = "button";
    rs.addEventListener("click", function(){
      rs.disabled = true;
      sb.from("stories").insert({ origem: s.id }).select("id").then(function(r){ rs.disabled = false; if (r.error) return toast(String(r.error.message || "").indexOf("muito_rapido") > -1 ? "Calma! Muitos stories hoje." : "Não foi possível adicionar agora."); toast("Adicionado ao seu story."); rs.hidden = true; loadStories(); });
    });
    acts.insertBefore(rs, acts.firstChild);
  }
  if (!dlg.open) dlg.showModal();
  stories.left = STORY_MS; stories.paused = false; dlg.classList.remove("paused"); setPauseIcon(false);
  stories.t0 = Date.now();
  if (md.video) {   // vídeo: dura o tempo do vídeo (até 1 minuto)
    vid.onloadedmetadata = function(){ var ms = Math.min(61000, Math.max(1500, (vid.duration || 5) * 1000)); stories.left = ms; stories.t0 = Date.now(); clearTimeout(stories.timer); if (!stories.paused) stories.timer = setTimeout(nextStory, ms); var br = document.querySelector("#storyBars .bar.run i"); if (br) br.style.animationDuration = ms + "ms"; };
    vid.play().catch(function(){});
    stories.timer = setTimeout(nextStory, 61000);
  } else stories.timer = setTimeout(nextStory, STORY_MS);
}
function openStory(g){ stories.cur = g; stories.idx = 0; showStory(); }
function nextStory(){
  var g = stories.cur; if (!g) return;
  if (stories.idx < g.items.length - 1) { stories.idx++; showStory(); return; }
  var i = stories.groups.indexOf(g), nx = stories.groups[i + 1];
  if (nx && nx.user_id !== uid()) { openStory(nx); } else closeStory();
}
function prevStory(){ if (stories.idx > 0) { stories.idx--; showStory(); } else showStory(); }
function closeStory(){ clearTimeout(stories.timer); stories.cur = null; try { $("storyVid").pause(); } catch(e){} var d = $("storyView"); if (d.open) d.close(); }
var swiped = false;
$("storyNext").addEventListener("click", function(){ if (!swiped) nextStory(); });
$("storyPrev").addEventListener("click", function(){ if (!swiped) prevStory(); });
$("storyViewClose").addEventListener("click", closeStory);
$("storyView").addEventListener("close", function(){ clearTimeout(stories.timer); });
$("storyView").addEventListener("click", function(e){ if (e.target === $("storyView")) closeStory(); });
document.addEventListener("keydown", function(e){ if (!$("storyView").open) return; if (e.key === "ArrowRight") nextStory(); else if (e.key === "ArrowLeft") prevStory(); });
auth.on(function(){ if (!auth.user) { stories.groups = []; stories.urls = {}; } else if (!stories.groups.length) loadStories(); });
// tocar no nome de quem está no story abre o perfil
$("storyNm").style.cursor = "pointer";
$("storyNm").addEventListener("click", function(){ var g = stories.cur; if (!g) return; $("storyViewClose").click(); go("perfil" + (g.user_id === uid() ? "" : "/" + g.user_id)); });

var ICO_PAUSE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>';
var ICO_PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5Z" fill="currentColor"/></svg>';
function setPauseIcon(paused){ var b = $("storyPause"); b.innerHTML = paused ? ICO_PLAY : ICO_PAUSE; b.setAttribute("aria-label", paused ? "Continuar story" : "Pausar story"); }
// Pausar: botão no topo ou segurar o dedo na foto. Ao soltar (ou tocar em ▶), continua de onde parou.
function pauseStory(on){
  var dlg = $("storyView"); if (!stories.cur || on === stories.paused) return;
  stories.paused = on; dlg.classList.toggle("paused", on);
  if (on) { clearTimeout(stories.timer); stories.left = Math.max(300, stories.left - (Date.now() - stories.t0)); }
  else { stories.t0 = Date.now(); stories.timer = setTimeout(nextStory, stories.left); }
  var vv = $("storyVid"); if (vv && !vv.hidden) { if (on) vv.pause(); else vv.play().catch(function(){}); }
  setPauseIcon(on);
}
$("storyPause").addEventListener("click", function(){ pauseStory(!stories.paused); });
var holdT = null, held = false;
$("storyView").querySelector(".story-img-wrap").addEventListener("pointerdown", function(){ held = false; holdT = setTimeout(function(){ held = true; pauseStory(true); }, 220); });
["pointerup", "pointercancel", "pointerleave"].forEach(function(ev){ $("storyView").querySelector(".story-img-wrap").addEventListener(ev, function(){ clearTimeout(holdT); if (held) { held = false; pauseStory(false); } }); });
document.addEventListener("keydown", function(e){ if ($("storyView").open && (e.key === " " || e.key === "p")) { e.preventDefault(); pauseStory(!stories.paused); } });

// Curtir story (o coração aparece para todos; o dono vê quantas curtidas teve)
function likeBtn(story, acts, dono){
  var b = h("button", "story-like"); b.type = "button"; b.setAttribute("aria-label", dono ? "Curtidas do story" : "Curtir story");
  var n = 0, liked = false, busy = false;
  function pinta(){ b.innerHTML = ""; b.classList.toggle("on", liked); b.append(h("span", "heart", liked ? "♥" : "♡")); if (n || dono) b.appendChild(h("small", null, String(n))); }
  pinta(); acts.appendChild(b);
  sb.from("stories_curtidas").select("user_id").eq("story_id", story.id).then(function(r){ var l = r.data || []; n = l.length; liked = l.some(function(x){ return x.user_id === uid(); }); pinta(); });
  if (dono) return;
  b.addEventListener("click", function(){
    if (busy) return; busy = true;
    var q = liked ? sb.from("stories_curtidas").delete().eq("story_id", story.id).eq("user_id", uid()) : sb.from("stories_curtidas").insert({ story_id: story.id });
    q.then(function(r){ busy = false; if (r.error) return toast("Não foi possível curtir agora."); liked = !liked; n += liked ? 1 : -1; pinta(); });
  });
}
// Arrastar para o lado: direita volta, esquerda avança
(function(){
  var wrap = $("storyView").querySelector(".story-img-wrap"), x0 = 0, y0 = 0, down = false;
  wrap.addEventListener("pointerdown", function(e){ down = true; x0 = e.clientX; y0 = e.clientY; });
  wrap.addEventListener("pointermove", function(e){ if (down && Math.abs(e.clientX - x0) > 12) clearTimeout(holdT); });
  wrap.addEventListener("pointerup", function(e){
    if (!down) return; down = false;
    var dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; setTimeout(function(){ swiped = false; }, 120); if (dx > 0) prevStory(); else nextStory(); }
  });
  wrap.addEventListener("pointercancel", function(){ down = false; });
})();

// Abre um story pelo id (aviso de menção); se ainda não carregou, carrega primeiro
function storyAbrirPorId(id, tentativa){
  tentativa = tentativa || 0;
  for (var i = 0; i < stories.groups.length; i++) { var g = stories.groups[i]; for (var k = 0; k < g.items.length; k++) if (g.items[k].id === id) { stories.cur = g; stories.idx = k; showStory(); return; } }
  if (tentativa === 0) { loadStories(); }
  if (tentativa < 6) setTimeout(function(){ storyAbrirPorId(id, tentativa + 1); }, 700); else toast("Esse story já saiu do ar.");
}

// Avião: compartilha o story como link (quem recebe vê pelo site). Só se a pessoa quiser.
function storyCompartilhar(g, s){
  var dono = g.user_id === uid() ? "Meu story" : "Story de " + g.nome, texto = "Olha esse story no Café, Graça & Fralda: " + dono;
  if (navigator.share) { navigator.share({ title: "Café, Graça & Fralda", text: texto, url: SITE_URL + "#mesa" }).catch(function(){}); return; }
  copyText(texto + " " + SITE_URL + "#mesa", "Texto e link copiados.");
}
