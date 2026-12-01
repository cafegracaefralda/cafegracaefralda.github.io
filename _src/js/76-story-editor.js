// Editor de story (estilo Instagram): texto, menção, enquete e figurinha sobre a foto ou o vídeo. As posições são guardadas em porcentagem.
var sed = { midia: null, els: [], busy: false, drag: null };
var SED_MAX = 12;
var SED_CORES = ["c0", "c1", "c2", "c3"];   // 0 branco sobre preto, 1 branco, 2 terracota sobre branco, 3 amarelo
var STICKERS = "😀 😍 🥰 😂 🙏 ❤️ 🔥 ✨ 🎉 ☕ 🍼 👶 👨‍👩‍👧 🏡 📖 ✝️ 🕊️ 🌿 🌞 🌈 ⭐ 💛 👏 💪 🙌 😴 🤗 😎 🥳 😭 🍰".split(" ");

// ----- desenho de um elemento (serve para o editor e para quem assiste) -----
function storyElDom(e, ctx){
  var el = h("div", "sel sel-" + e.t); el.style.left = e.x + "%"; el.style.top = e.y + "%";
  if (e.t === "texto") { el.classList.add(SED_CORES[e.c || 0]); el.textContent = e.v; }
  else if (e.t === "fig") { el.textContent = e.v; el.classList.add("sel-fig-" + (e.s || 1)); }
  else if (e.t === "link") {
    var dom = String(e.u || "").replace(/^https?:\/\/(www\.)?/i, "").split("/")[0];
    var lk = h(ctx && ctx.ver ? "a" : "span", "sel-link-chip"); lk.append(icon("i-link"), document.createTextNode(" " + (e.l || dom)));
    if (ctx && ctx.ver && /^https?:\/\//i.test(e.u || "")) { lk.href = e.u; lk.target = "_blank"; lk.rel = "noopener noreferrer nofollow ugc"; lk.addEventListener("click", function(ev){ ev.stopPropagation(); }); }
    el.appendChild(lk);
  }
  else if (e.t === "mencao") {
    var a = h(ctx && ctx.ver ? "button" : "span", "sel-mencao-chip", "@" + e.nome); if (ctx && ctx.ver) { a.type = "button"; a.addEventListener("click", function(ev){ ev.stopPropagation(); if (ctx.abrirPerfil) ctx.abrirPerfil(e.id); }); }
    el.appendChild(a);
  } else if (e.t === "enquete") {
    el.appendChild(h("b", "sel-q", e.q));
    var box = h("div", "sel-opts");
    e.o.forEach(function(txt, i){ var b = h("button", "sel-opt", txt); b.type = "button"; b.dataset.i = i; box.appendChild(b); });
    el.appendChild(box);
  }
  return el;
}

// ----- editor -----
function sedAbrir(m){
  sed.midia = m; sed.els = []; $("sedOver").innerHTML = ""; $("sedPanel").hidden = true; $("sedDica").hidden = false;
  if (m.kind === "video") { $("sedImg").hidden = true; $("sedVid").hidden = false; $("sedVid").src = m.url; $("sedVid").play().catch(function(){}); }
  else { $("sedVid").hidden = true; $("sedVid").removeAttribute("src"); $("sedImg").hidden = false; $("sedImg").src = m.url; }
  $("sedStage").style.setProperty("--sbg", m.kind === "video" ? "none" : 'url("' + m.url + '")');
  $("storyEd").showModal();
}
function sedFechar(){ if ($("storyEd").open) $("storyEd").close(); try { $("sedVid").pause(); } catch(e){} if (sed.midia && sed.midia.url) URL.revokeObjectURL(sed.midia.url); sed.midia = null; }
$("sedClose").addEventListener("click", sedFechar);
$("storyEscolhaX").addEventListener("click", function(){ $("storyEscolha").close(); });
$("storyEscFoto").addEventListener("click", function(){ $("storyEscolha").close(); storyInput.click(); });
$("storyEscVideo").addEventListener("click", function(){ $("storyEscolha").close(); storyVideoIn.click(); });

// itens novos entram escalonados, para não ficarem um em cima do outro
function sedAdd(e){
  if (sed.els.length >= SED_MAX) return toast("Máximo de " + SED_MAX + " itens no story.");
  e.x = e.x == null ? 50 : e.x; e.y = e.y == null ? 24 + (sed.els.length % 6) * 11 : e.y; sed.els.push(e); sedRender(); $("sedPanel").hidden = true; $("sedDica").hidden = true;
}
function sedRender(){
  var over = $("sedOver"); over.innerHTML = "";
  sed.els.forEach(function(e, i){
    var d = storyElDom(e, { ver: false }); d.dataset.i = i;
    d.addEventListener("pointerdown", function(ev){ sedDragStart(ev, d, i); });
    d.addEventListener("click", function(){ if (sed.drag && sed.drag.moved) return; if (e.t === "texto") { e.c = ((e.c || 0) + 1) % 4; sedRender(); } });
    over.appendChild(d);
  });
}
function sedDragStart(ev, d, i){
  ev.preventDefault(); var st = $("sedStage").getBoundingClientRect(); d.setPointerCapture && d.setPointerCapture(ev.pointerId);
  var r0 = d.getBoundingClientRect(), offX = ev.clientX - (r0.left + r0.width / 2), offY = ev.clientY - (r0.top + r0.height / 2);   // segura onde tocou: o item não pula para baixo do dedo
  var mw = r0.width / st.width * 50, mh = r0.height / st.height * 50;                                                              // metade do item em %: ele não sai da tela
  sed.drag = { d: d, i: i, st: st, moved: false, x0: ev.clientX, y0: ev.clientY, lixo: false };
  d.classList.add("drag");
  d.onpointermove = function(e2){
    var dr = sed.drag; if (!dr) return; if (Math.abs(e2.clientX - dr.x0) + Math.abs(e2.clientY - dr.y0) > 6) dr.moved = true; if (!dr.moved) return;
    var x = Math.min(100 - Math.min(mw, 48), Math.max(Math.min(mw, 48), (e2.clientX - offX - dr.st.left) / dr.st.width * 100));
    var y = Math.min(100 - Math.min(mh, 48), Math.max(Math.min(mh, 48), (e2.clientY - offY - dr.st.top) / dr.st.height * 100));
    dr.d.style.left = x + "%"; dr.d.style.top = y + "%"; sed.els[dr.i].x = Math.round(x * 10) / 10; sed.els[dr.i].y = Math.round(y * 10) / 10;
    var tr = $("sedTrash"); tr.hidden = false; var q = tr.getBoundingClientRect();
    dr.lixo = e2.clientX > q.left - 24 && e2.clientX < q.right + 24 && e2.clientY > q.top - 24 && e2.clientY < q.bottom + 24;   // só apaga se soltar em cima da lixeira
    tr.classList.toggle("on", dr.lixo);
  };
  d.onpointerup = d.onpointercancel = function(){
    var dr = sed.drag; if (!dr) return; var apagar = dr.lixo && dr.moved; $("sedTrash").hidden = true; $("sedTrash").classList.remove("on");
    if (apagar) { sed.els.splice(dr.i, 1); } dr.d.classList.remove("drag"); d.onpointermove = d.onpointerup = d.onpointercancel = null;
    var moved = dr.moved; setTimeout(function(){ sed.drag = null; }, 0); if (apagar || moved) sedRender();
  };
}

// ----- ferramentas (painel de baixo) -----
function sedPanel(tipo){
  var p = $("sedPanel"); p.innerHTML = ""; p.hidden = false;
  var fecha = h("button", "sed-fecha", "Fechar"); fecha.type = "button"; fecha.addEventListener("click", function(){ p.hidden = true; });
  if (tipo === "texto") {
    var t = h("input"); t.maxLength = 80; t.placeholder = "Escreva o texto"; t.setAttribute("aria-label", "Texto do story");
    var ok = h("button", "btn btn-terra btn-sm", "Adicionar"); ok.type = "button";
    ok.addEventListener("click", function(){ var v = t.value.trim(); if (!v) return; sedAdd({ t: "texto", v: v, c: 0 }); });
    t.addEventListener("keydown", function(e){ if (e.key === "Enter") { e.preventDefault(); ok.click(); } });
    p.append(t, ok, fecha); t.focus();
  } else if (tipo === "mencao") {
    var b = h("input"); b.type = "search"; b.placeholder = "Buscar pessoa pelo nome"; b.setAttribute("aria-label", "Buscar pessoa"); var lista = h("div", "sed-lista");
    function pinta(){
      lista.innerHTML = ""; var q = semAcento(b.value), vistos = 0;
      (feed.members || []).forEach(function(m){
        if (vistos >= 6 || (q && semAcento(m.nome || "").indexOf(q) < 0)) return; vistos++;
        var it = h("button", "side-person"); it.type = "button"; var tx = h("span"); tx.append(h("b", null, m.nome || "Alguém")); it.append(avSpan(m.user_id, m.nome), tx);
        it.addEventListener("click", function(){ sedAdd({ t: "mencao", id: m.user_id, nome: String(m.nome || "Alguém").slice(0, 30) }); }); lista.appendChild(it);
      });
      if (!vistos) lista.appendChild(h("p", "hint", "Ninguém com esse nome."));
    }
    b.addEventListener("input", pinta); if (!(feed.members || []).length && typeof loadMembers === "function") { loadMembers(); setTimeout(pinta, 900); } pinta();
    p.append(b, lista, fecha); b.focus();
  } else if (tipo === "enquete") {
    var q = h("input"); q.maxLength = 60; q.placeholder = "Pergunta da enquete"; q.setAttribute("aria-label", "Pergunta");
    var o1 = h("input"); o1.maxLength = 24; o1.placeholder = "Opção 1"; o1.value = "Sim"; var o2 = h("input"); o2.maxLength = 24; o2.placeholder = "Opção 2"; o2.value = "Não";
    var ok2 = h("button", "btn btn-terra btn-sm", "Adicionar enquete"); ok2.type = "button";
    ok2.addEventListener("click", function(){ var qq = q.value.trim(), a = o1.value.trim(), c = o2.value.trim(); if (!qq || !a || !c) return toast("Preencha a pergunta e as duas opções."); sedAdd({ t: "enquete", q: qq, o: [a, c] }); });
    p.append(q, o1, o2, ok2, fecha); q.focus();
  } else if (tipo === "link") {
    var u = h("input"); u.type = "url"; u.inputMode = "url"; u.maxLength = 300; u.placeholder = "Cole o link (https://…)"; u.setAttribute("aria-label", "Link");
    var l = h("input"); l.maxLength = 24; l.placeholder = "Nome do botão (opcional)"; l.setAttribute("aria-label", "Nome do botão");
    var ok3 = h("button", "btn btn-terra btn-sm", "Adicionar link"); ok3.type = "button";
    ok3.addEventListener("click", function(){
      var v = u.value.trim(); if (v && !/^https?:\/\//i.test(v)) v = "https://" + v;
      if (!/^https?:\/\/[^\s]+\.[^\s]+$/i.test(v)) return toast("Cole um link válido, como https://site.com");
      sedAdd({ t: "link", u: v.slice(0, 300), l: l.value.trim().slice(0, 24) });
    });
    p.append(u, l, ok3, fecha); u.focus();
  } else if (tipo === "fig") {
    var g = h("div", "sed-figs");
    STICKERS.forEach(function(em){ var bt = h("button", null, em); bt.type = "button"; bt.addEventListener("click", function(){ sedAdd({ t: "fig", v: em, s: 2 }); }); g.appendChild(bt); });
    p.append(g, fecha);
  }
}
$$("#storyEd .sed-tools button").forEach(function(b){ b.addEventListener("click", function(){ sedPanel(b.dataset.tool); }); });

// ----- publicar -----
function sedLimpa(){
  return sed.els.map(function(e){
    var o = { t: e.t, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10 };
    if (e.t === "texto") { o.v = String(e.v).slice(0, 80); o.c = e.c || 0; }
    else if (e.t === "fig") { o.v = e.v; o.s = e.s || 2; }
    else if (e.t === "link") { o.u = String(e.u).slice(0, 300); o.l = String(e.l || "").slice(0, 24); }
    else if (e.t === "mencao") { o.id = e.id; o.nome = String(e.nome).slice(0, 30); }
    else if (e.t === "enquete") { o.q = String(e.q).slice(0, 60); o.o = [String(e.o[0]).slice(0, 24), String(e.o[1]).slice(0, 24)]; }
    return o;
  });
}
$("sedPost").addEventListener("click", function(){
  var m = sed.midia; if (!m || !sb || !auth.user || sed.busy) return;
  sed.busy = true; $("sedPost").disabled = true;
  var video = m.kind === "video", ext = video ? m.ext : "jpg", path = uid() + "/" + newUuid() + "." + ext, tipo = video ? m.tipo : "image/jpeg";
  var els = sedLimpa();
  sb.storage.from("mural").upload(path, m.blob, { contentType: tipo, upsert: false }).then(function(u){
    if (u && u.error) { var ea = new Error("arquivo"); ea.detail = String(u.error.message || u.error.error || ""); throw ea; }
    var row = video ? { video: path } : { foto: path };
    if (els.length) row.elementos = els;
    return sb.from("stories").insert(row).select("id").then(function(r){
      if (r.error && els.length && /elementos|column|schema/i.test(String(r.error.message || ""))) {   // banco ainda sem o v23: publica sem os itens
        delete row.elementos; return sb.from("stories").insert(row).select("id");
      }
      return r;
    });
  }).then(function(r){
    if (r.error) { sb.storage.from("mural").remove([path]); throw new Error(String(r.error.message || "").indexOf("muito_rapido") > -1 ? "rapido" : "story"); }
    sedFechar(); toast("Story publicado. Some em 24 horas."); loadStories();
  }).catch(function(err){ toast(err.message === "rapido" ? "Calma! Muitos stories hoje." : err.message === "arquivo" ? (/size|exceed|large|413|too big/i.test(err.detail || "") ? "O vídeo é maior do que o servidor aceita agora." : "Não foi possível enviar o arquivo. " + String(err.detail || "").slice(0, 60)).trim() : "Não foi possível publicar o story."); }).then(function(){ sed.busy = false; $("sedPost").disabled = false; });
});

// ----- quem assiste: itens por cima da mídia, enquete que dá para votar -----
function storyOverlay(s, md){
  var over = $("storyOver"); over.innerHTML = "";
  (md.elementos || []).forEach(function(e){
    var d = storyElDom(e, { ver: true, abrirPerfil: function(id){ closeStory(); go("perfil" + (id === uid() ? "" : "/" + id)); } });
    if (e.t === "enquete") storyEnquete(s, d, e);
    over.appendChild(d);
  });
}
function storyEnquete(s, d, e){
  var dono = s.user_id === uid(), btns = d.querySelectorAll(".sel-opt"), meu = null;
  function mostra(cont){
    var tot = (cont[0] || 0) + (cont[1] || 0);
    btns.forEach(function(b, i){ var pct = tot ? Math.round((cont[i] || 0) / tot * 100) : 0; b.classList.add("res"); b.classList.toggle("meu", meu === i); b.style.setProperty("--p", pct + "%"); b.innerHTML = ""; b.append(h("span", "o-t", e.o[i]), h("span", "o-p", pct + "%")); b.disabled = true; });
  }
  function carrega(){
    return Promise.all([sb.rpc("story_enquete", { p_story: s.id }), sb.from("story_votos").select("opcao").eq("story_id", s.id).eq("user_id", uid())]).then(function(r){
      var cont = {}; (r[0].data || []).forEach(function(x){ cont[x.opcao] = Number(x.n); });
      meu = r[1].data && r[1].data.length ? r[1].data[0].opcao : null;
      if (meu != null || dono) mostra(cont);
    });
  }
  btns.forEach(function(b, i){
    b.addEventListener("click", function(ev){
      ev.stopPropagation(); if (dono || meu != null) return;
      sb.from("story_votos").insert({ story_id: s.id, opcao: i }).then(function(r){ if (r.error) return toast("Não foi possível votar agora."); meu = i; carrega(); });
    });
  });
  carrega();
}

// O palco do editor e o do story têm tamanhos diferentes: tudo por cima da foto é medido em "u" (1% da largura do palco), para o story sair igual ao que a pessoa montou
(function(){
  ["sedStage", "svStage"].forEach(function(id){
    var st = document.getElementById(id); if (!st) return;
    function mede(){ var w = st.getBoundingClientRect().width; if (w > 0) st.style.setProperty("--u", (w / 100).toFixed(3) + "px"); }
    mede(); if (window.ResizeObserver) new ResizeObserver(mede).observe(st); window.addEventListener("resize", mede);
  });
})();
