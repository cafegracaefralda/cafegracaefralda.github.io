// Prateleira: publicações da comunidade (texto, foto, vídeo, PDF, YouTube, link) e as oficiais (com selo). Qualquer pessoa lê; publicar, curtir e comentar exige login.
var home = { items: [], more: false, loaded: false, tok: 0 };
var semana = { items: [], more: false, loaded: false, tok: 0, tipos: ["semana"] }, livros = { items: [], more: false, loaded: false, tok: 0, tipos: ["livro"] };   // espaços próprios do modo site
var pubFiltro = "all";
var pub = { items: [], likes: {}, cmts: {}, open: {}, loaded: false, more: false, tok: 0, focus: "", file: null, busy: false };
var PUB_PAGE = 12, PUB_URL = "https://cafegracaefralda.com.br/";
var TIPO_OF = { aviso: "📣 Aviso", devocional: "📖 Devocional", evento: "📅 Evento", parceiro: "🤝 Parceiro", semana: "📅 Postagem da semana", livro: "📚 Livro" };
var TIPO_PUB = { texto: "Publicação", foto: "📷 Foto", video: "🎬 Vídeo", audio: "🎧 Áudio", pdf: "📄 PDF", youtube: "▶️ YouTube", link: "🔗 Link" };

function pubFileUrl(path){ try { return sb.storage.from("prateleira").getPublicUrl(path).data.publicUrl; } catch(e){ return ""; } }
function ytId(url){
  var m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/.exec(String(url || ""));
  return m ? m[1] : "";
}
// Modo site: espaço exclusivo da postagem da semana e dos livros
var WA_NUM = "5581992702353", IG_URL = "https://www.instagram.com/denny___silva/";
function contatoBotoes(){
  var w = h("div", "post-contato");
  var wa = h("a", "btn btn-wa btn-sm", "WhatsApp"); wa.href = "https://wa.me/" + WA_NUM + "?text=" + encodeURIComponent("Oi, Denny! Li a postagem da semana no Café, Graça & Fralda."); wa.target = "_blank"; wa.rel = "noopener";
  var ig = h("a", "btn btn-ghost btn-sm", "Instagram"); ig.href = IG_URL; ig.target = "_blank"; ig.rel = "noopener";
  var ic = function(a, id){ var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#" + id); s.appendChild(u); a.insertBefore(s, a.firstChild); };
  ic(wa, "i-wa"); ic(ig, "i-ig");
  w.append(h("span", "post-contato-t", "Fale com o autor"), wa, ig); return w;
}
function semRodape(t){ return String(t || "").replace(/\n*📲[^\n]*\s*$/, "").replace(/\n*Fale com o autor:[^\n]*\s*$/, "").replace(/(^|\n)(?:🏠|💬|📍)\uFE0F?\s*/gu, "$1"); }
// postagem da semana: mostra só o começo, com botão para ler inteira
function colapsavel(el){
  el.classList.add("colapsa");
  var b = h("button", "link colapsa-btn", "Ler a postagem completa"); b.type = "button"; b.setAttribute("aria-expanded", "false");
  b.addEventListener("click", function(){ var a = el.classList.toggle("aberto"); b.textContent = a ? "Mostrar menos" : "Ler a postagem completa"; b.setAttribute("aria-expanded", a ? "true" : "false"); });
  return b;
}
function postaInicial(){
  var P = POSTA_INICIAL, el = h("article", "post oficial post-fixa");
  var top = h("div", "post-fixa-top"); top.append(h("b", null, "Café, Graça & Fralda"), h("small", null, "Postagem da semana · " + P.data));
  el.append(top, h("h3", "post-fixa-t", P.titulo));
  semRodape(P.texto).split("\n\n").forEach(function(par, i){ el.appendChild(h("p", "post-fixa-p", par)); if (i === 0) el.appendChild(colapsavel(el)); });
  var q = h("blockquote", "devo-verse", "“" + P.versiculo + "”"); q.appendChild(h("span", "ref", P.referencia)); el.appendChild(q);
  el.appendChild(contatoBotoes());
  var cx = h("div", "post-cmt"); cx.append(h("b", null, "Conversa da semana"), h("p", "hint", "Quer comentar? Entre com o Google ou o e-mail. Para só ler, é só continuar por aqui. Os comentários abrem aqui em instantes.")); el.appendChild(cx);
  return el;
}
function livroEstatico(){
  var el = h("div", "livro-card"), img = h("img"); img.src = "livro/capa.jpg"; img.alt = "Capa do livro Entre o Café e a Fralda, tem Graça"; img.width = 220; img.height = 316; img.loading = "lazy";
  var tx = h("div", "livro-info");
  var b1 = h("a", "btn btn-terra", "Baixar o PDF"); b1.href = "livro/entre-o-cafe-e-a-fralda-tem-graca.pdf"; b1.setAttribute("download", "Entre-o-Cafe-e-a-Fralda-tem-Graca.pdf");
  var b2 = h("a", "btn btn-ghost", "Ler no navegador"); b2.href = "livro/entre-o-cafe-e-a-fralda-tem-graca.pdf"; b2.target = "_blank"; b2.rel = "noopener";
  var bt = h("div", "livro-btns"); bt.append(b1, b2);
  tx.append(h("h3", null, "Entre o Café e a Fralda, tem Graça"), h("p", null, "16 capítulos sobre criar filhos com fé, firmeza e ternura. Cada um tem uma tarefa para fazer em casa."), bt, h("small", null, "PDF gratuito · 74 páginas"));
  el.append(img, tx); return el;
}
function renderSecoes(){
  var sb1 = $("semanaBox"), lb = $("livrosBox"); if (!sb1 || !lb) return; sb1.innerHTML = ""; lb.innerHTML = "";
  var s = semana.items.slice().sort(function(a, b){ return a.criado_em < b.criado_em ? 1 : -1; });
  if (!s.length && semana.loaded && typeof POSTA_INICIAL !== "undefined") { sb1.appendChild(postaInicial()); }
  else if (!s.length) { var e = h("div", "empty card"); if (!semana.loaded) e.classList.add("skel"); e.append(h("h3", null, semana.loaded ? "O primeiro texto sai na próxima quarta" : "Carregando…"), h("p", null, semana.loaded ? "Às 20h30 ele chega aqui e no e-mail de quem quiser receber." : "")); sb1.appendChild(e); }
  else {
    if (pub.open[s[0].id] === undefined) pub.open[s[0].id] = true;   // a conversa já fica aberta na postagem da semana
    sb1.appendChild(renderPub(s[0], "sem-"));
    if (s.length > 1) {
      sb1.appendChild(h("h3", "sec-sub", "Postagens anteriores"));
      s.slice(1).forEach(function(p){
        var d = h("details", "ant"), sm = h("summary", null, (p.titulo || "Postagem") + " · " + ago(p.criado_em));
        d.appendChild(sm); d.addEventListener("toggle", function(){ if (d.open && !d.querySelector(".post")) d.appendChild(renderPub(p, "sem-")); }); sb1.appendChild(d);
      });
    }
  }
  var l = livros.items.slice().sort(function(a, b){ return a.criado_em < b.criado_em ? 1 : -1; });
  if (!l.length && livros.loaded) { lb.appendChild(livroEstatico()); }
  else if (!l.length) { var e2 = h("div", "empty card"); if (!livros.loaded) e2.classList.add("skel"); e2.append(h("h3", null, livros.loaded ? "O livro está quase pronto" : "Carregando…"), h("p", null, livros.loaded ? "Quando ele estiver pronto, você lê e baixa por aqui." : "")); lb.appendChild(e2); }
  else l.forEach(function(p){ lb.appendChild(renderPub(p, "liv-")); });
}
function pubImgUrl(p){ var f = (p.fotos && p.fotos[0]) || (p.tipo === "foto" ? p.arquivo : ""); return f ? pubFileUrl(f) : ""; }
function pubUrl(p){ return SITE_URL + "#pub/" + p.id; }
function pubShareText(p){
  var head = p.titulo || (p.texto || "").split("\n")[0].slice(0, 70) || "Publicação da comunidade";
  var extra = p.youtube ? "\n\n▶ https://youtu.be/" + p.youtube : p.link ? "\n\n" + p.link : p.arquivo ? "\n\n" + pubFileUrl(p.arquivo) : "";
  return (p.oficial ? "📣 *" : "☕ *") + head + "*" + (p.texto && p.titulo ? "\n\n" + p.texto.slice(0, 300) : p.texto && p.texto.length > 70 ? "\n\n" + p.texto.slice(0, 300) : "") + extra + "\n\nVeja a postagem no Café, Graça & Fralda: " + pubUrl(p);
}
function needLogin(msg){ toast(msg || "Entre com o Google para participar."); }

/* ---------- Destaque: devocional da semana ---------- */
function casaHead(sub){
  var top = h("div", "post-top"), who = h("div", "grow"), av = h("span", "avatar casa");
  av.innerHTML = '<svg><use href="#logo"/></svg>';
  var b = h("b", null, "Café, Graça & Fralda"); b.appendChild(h("span", "selo", "✓"));
  who.append(b, h("small", null, sub));
  top.append(av, who);
  return top;
}
function linkBtn(cls, href, ic, label){ var a = h("a", "btn btn-sm " + cls); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; a.append(icon(ic), document.createTextNode(label)); return a; }
function renderDestaque(){
  if (typeof FEATURED === "undefined") return;
  ["destaqueDevo", "homeDevo"].forEach(function(id){
    var el = $(id); if (!el) return; el.innerHTML = "";
    var a = FEATURED;
    el.appendChild(casaHead("📖 Devocional da semana · 5 minutos"));
    el.appendChild(h("h3", null, a.title));
    el.appendChild(h("p", "of-verse", quoteVerse(a.passage[0]) + " — " + a.passage[1]));
    var acts = h("div", "post-acts acts-txt");
    var read = h("button", null); read.type = "button"; read.append(icon("i-book"), document.createTextNode("Ler agora")); read.addEventListener("click", function(){ openReader(a); });
    acts.append(read, linkBtn("", "https://wa.me/?text=" + encodeURIComponent(shareText(a)), "i-share", "Compartilhar"), igBtn({ acao: "ler", title: a.title, body: a.passage[0] }));
    el.appendChild(acts);
  });
}

/* ---------- Publicar ---------- */
function pubSync(){
  var inn = !!auth.user;
  $("pubForm").hidden = !inn; $("pubGate").hidden = inn;
  $("pubAv").textContent = initial(auth.name()); avTag($("pubAv"), uid()); $("pubAdmin").hidden = !auth.admin; $("pubVideoBox").hidden = !auth.admin;
  if (inn) $("pubText").placeholder = phCompartilhe(firstName(auth.name()));
}
function pubClearAttach(){ pub.file = null; $("pubAttach").hidden = true; $("pubAttachName").textContent = ""; }
function pubClearLink(){ $("pubLink").value = ""; $("pubLinkRow").hidden = true; }
function pubSetFile(f){ pub.file = f; pubClearLink(); $("pubAttachName").textContent = f.label; $("pubAttach").hidden = false; }
function sizeTxt(n){ return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
$("pubFoto").addEventListener("change", function(){
  var f = this.files && this.files[0]; this.value = ""; if (!f) return;
  shrinkPhoto(f).then(function(blob){ pubSetFile({ blob: blob, kind: "foto", ext: "jpg", type: "image/jpeg", name: "foto.jpg", label: "📷 Foto · " + sizeTxt(blob.size) }); }, function(e){ if (e && e.message === "nsfw") return; toast("Não consegui usar essa foto."); });
});
$("pubVideo").addEventListener("change", function(){
  var f = this.files && this.files[0]; this.value = ""; if (!f) return;
  if (f.size > 30 * 1024 * 1024) return toast("O vídeo tem mais de 30 MB. Escolha um mais curto ou cole o link do YouTube.");
  var webm = f.type === "video/webm";
  pubSetFile({ blob: f, kind: "video", ext: webm ? "webm" : "mp4", type: webm ? "video/webm" : "video/mp4", name: f.name || "video", label: "🎬 " + (f.name || "Vídeo") + " · " + sizeTxt(f.size) });
});
$("pubAudio").addEventListener("change", function(){
  var f = this.files && this.files[0]; this.value = ""; if (!f) return;
  var m = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/webm": "webm", "audio/ogg": "ogg" }[f.type];
  if (!m) return toast("Escolha um áudio MP3, M4A, OGG ou WebM.");
  if (f.size > 10 * 1024 * 1024) return toast("O áudio tem mais de 10 MB.");
  pubSetFile({ blob: f, kind: "audio", ext: m, type: f.type, name: f.name || "audio." + m, label: "🎧 " + (f.name || "Áudio") + " · " + sizeTxt(f.size) });
});
$("pubPdf").addEventListener("change", function(){
  var f = this.files && this.files[0]; this.value = ""; if (!f) return;
  if (f.type !== "application/pdf") return toast("Escolha um arquivo PDF.");
  if (f.size > 30 * 1024 * 1024) return toast("O PDF tem mais de 30 MB.");
  pubSetFile({ blob: f, kind: "pdf", ext: "pdf", type: "application/pdf", name: f.name || "documento.pdf", label: "📄 " + (f.name || "PDF") + " · " + sizeTxt(f.size) });
});
$("pubLinkBtn").addEventListener("click", function(){ pubClearAttach(); $("pubLinkRow").hidden = false; $("pubLink").focus(); });
$("pubLinkDel").addEventListener("click", pubClearLink);
$("pubAttachDel").addEventListener("click", pubClearAttach);

$("pubForm").addEventListener("submit", function(e){
  e.preventDefault();
  if (!sb || !auth.user || pub.busy) return;
  var st = $("pubStatus"), texto = $("pubText").value.trim(), link = $("pubLink").value.trim(), file = pub.file;
  var yt = link ? ytId(link) : "";
  if (link && !yt && !/^https?:\/\/[^\s]+$/i.test(link)) return setStatus(st, "O link precisa começar com https://", "err");
  var titulo = auth.admin ? val("pubTitulo") : "";
  if (!texto && !file && !link && !titulo) return setStatus(st, "Escreva algo ou anexe uma foto, vídeo, PDF ou link.", "err");
  var oficialTipo = auth.admin ? $("pubTipo").value : "";
  var row = { tipo: oficialTipo || (file ? file.kind : yt ? "youtube" : link ? "link" : "texto"), titulo: titulo || null, texto: texto, arquivo: null, arquivo_nome: null,
              youtube: yt || null, link: link && !yt ? link : null, link_texto: link && !yt ? "Abrir link" : null };
  if (oficialTipo) { row.oficial = true; row.fixado = $("pubFixar").checked; }
  pub.busy = true; $("pubSend").disabled = true; setStatus(st, file ? "Enviando o arquivo…" : "Publicando…");
  var path = null, up = Promise.resolve();
  if (file) { path = uid() + "/" + newUuid() + "." + file.ext; row.arquivo = path; row.arquivo_nome = String(file.name).slice(0, 120); up = sb.storage.from("prateleira").upload(path, file.blob, { contentType: file.type, upsert: false }); }
  up.then(function(u){
    if (u && u.error) { var ef = new Error("arquivo"); ef.detail = u.error.message || ""; throw ef; }
    return sb.from("pubs").insert(row).select("id,user_id,autor,oficial,tipo,titulo,texto,arquivo,arquivo_nome,youtube,link,link_texto,fixado,aprovado,criado_em,editado_em");
  }).then(function(r){
    if (r.error || !r.data || !r.data.length) { if (path) sb.storage.from("prateleira").remove([path]); var er = new Error(String(r.error && r.error.message || "").indexOf("muito_rapido") > -1 ? "rapido" : "post"); er.detail = r.error ? (r.error.message || r.error.code || "") : "sem resposta"; throw er; }
    var p = r.data[0]; pub.items.unshift(p); if (p.oficial) home.items.unshift(p); pub.likes[p.id] = []; pub.cmts[p.id] = []; renderPubs();
    $("pubText").value = ""; $("pubTitulo").value = ""; $("pubFixar").checked = false; pubClearAttach(); pubClearLink(); setStatus(st, ""); toast("Publicado na Prateleira.");
  }).catch(function(err){
    var msg = err.message === "rapido" ? "Calma! Muitas publicações em pouco tempo." : err.message === "arquivo" ? "Não foi possível enviar o arquivo (máximo 30 MB)." : "Não foi possível publicar agora. Tente de novo.";
    setStatus(st, msg + (err.detail ? " (Detalhe técnico: " + err.detail + ")" : ""), "err"); toast(msg);
  }).then(function(){ pub.busy = false; $("pubSend").disabled = false; });
});

/* ---------- Carregar e mostrar ---------- */
function fetchPubs(st, reset, soOficial){
  if (!sb) { renderPubs(); return; }
  var tok = ++st.tok, base = reset ? [] : st.items;
  if (reset) { st.items = []; st.loaded = false; }
  var cols = "id,autor,oficial,tipo,titulo,texto,arquivo,arquivo_nome,youtube,link,link_texto,fixado,aprovado,criado_em,editado_em" + (auth.user ? ",user_id" : "");
  function consulta(cs, vip){
    var q = sb.from("pubs").select(cs).order("fixado", { ascending: false }).order("criado_em", { ascending: false }).range(base.length, base.length + PUB_PAGE - 1);
    if (st.tipos) q = q.in("tipo", st.tipos).eq("oficial", true); else if (soOficial) q = vip ? q.or("oficial.eq.true,vip.eq.true") : q.eq("oficial", true);
    return q;
  }
  consulta(cols + ",topo_em,fotos,videos,docs,docs_nomes,vip", true).then(function(r){ return r.error ? consulta(cols + ",fotos,videos,docs,docs_nomes,vip", true) : r; }).then(function(r){ return r.error ? consulta(cols + ",fotos,videos,docs,docs_nomes") : r; }).then(function(r){ return r.error ? consulta(cols) : r; }).then(function(r){
    if (!r.data || tok !== st.tok) return;
    var fresh = r.data, ids = fresh.map(function(x){ return x.id; });
    st.more = fresh.length === PUB_PAGE;
    if (!ids.length) { st.loaded = true; renderPubs(); return; }
    return Promise.all([
      sb.from("pub_curtidas").select(auth.user ? "pub_id,user_id" : "pub_id").in("pub_id", ids),
      sb.from("pub_comentarios").select(auth.user ? "id,pub_id,user_id,nome,texto,criado_em,editado_em" : "id,pub_id,nome,texto,criado_em").in("pub_id", ids).order("criado_em", { ascending: true })
    ]).then(function(x){
      if (tok !== st.tok) return;
      fresh.forEach(function(q2){ pub.likes[q2.id] = []; pub.cmts[q2.id] = []; });
      (x[0].data || []).forEach(function(l){ (pub.likes[l.pub_id] = pub.likes[l.pub_id] || []).push(l.user_id || "x"); });
      (x[1].data || []).forEach(function(c){ (pub.cmts[c.pub_id] = pub.cmts[c.pub_id] || []).push(c); });
      st.items = base.concat(fresh); st.loaded = true; renderPubs();
    });
  });
}
function loadPubs(reset){ fetchPubs(pub, reset, false); }
function loadHome(reset){ fetchPubs(home, reset, true); if (MODO === "site") { fetchPubs(semana, reset, true); fetchPubs(livros, reset, true); } if (reset !== false) { loadHomeMesa(); if (typeof loadHomeColunas === "function") loadHomeColunas(); } }
// Posts da administração com PDF (ex.: lançamentos) também aparecem em A Casa, com as fotos e o PDF
var homeMesaTok = 0;
function loadHomeMesa(){
  var hm = $("homeMesa"); if (hm) hm.innerHTML = ""; return;   // A Casa só mostra o que é da Casa; posts da Mesa ficam na Mesa
  if (!sb || !auth.user) return;
  var tok = ++homeMesaTok;
  sb.from("posts").select("id,nome,texto,foto,fotos,anexo,anexo_nome,link,criado_em").or("anexo.not.is.null,link.not.is.null").order("criado_em", { ascending: false }).limit(2).then(function(r){ return r.error ? sb.from("posts").select("id,nome,texto,foto,fotos,anexo,anexo_nome,criado_em").not("anexo", "is", null).order("criado_em", { ascending: false }).limit(2) : r; }).then(function(r){
    if (tok !== homeMesaTok) return;
    var box = $("homeMesa"); box.innerHTML = "";
    if (r.error || !r.data || !r.data.length) return;
    return signPhotos(r.data).then(function(){
      if (tok !== homeMesaTok) return; box.innerHTML = "";
      r.data.forEach(function(p){
        var el = h("article", "post oficial"), top = h("div", "post-top"), who = h("div", "grow");
        who.append(h("b", null, p.nome || "Mesa"), h("small", null, ago(p.criado_em) + " · da Mesa"));
        top.append(avLink(null, p.nome), who); el.appendChild(top);
        var ptx = h("p", "post-text"); ptx.appendChild(richText(p.texto)); el.appendChild(ptx);
        var fl = p.fotos && p.fotos.length ? p.fotos : (p.foto ? [p.foto] : []);
        if (fl.length) el.appendChild(galeria(fl.map(function(f){ return feed.urls[f] || ""; }), "Foto"));
        if (p.anexo && feed.urls[p.anexo]) { var an = h("a", "post-anexo"); an.href = feed.urls[p.anexo]; an.target = "_blank"; an.rel = "noopener noreferrer"; var at = h("div"); at.append(h("b", null, p.anexo_nome || "Documento em PDF"), h("small", null, "Toque para abrir o PDF")); an.append(h("span", null, "📄"), at); el.appendChild(an); }
        if (p.link && /^https:\/\//.test(p.link)) { var lc = h("a", "post-anexo"); lc.href = p.link; lc.target = "_blank"; lc.rel = "noopener noreferrer nofollow"; var lt = h("div"); lt.append(h("b", null, p.link.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 50)), h("small", null, "Toque para abrir o link")); lc.append(h("span", null, "🔗"), lt); el.appendChild(lc); }
        var acts = h("div", "post-acts"), bt = h("button", null, "Ver na Mesa"); bt.type = "button"; bt.addEventListener("click", function(){ go("mesa"); }); acts.appendChild(bt); el.appendChild(acts);
        box.appendChild(el);
      });
    });
  });
}
function reloadPubs(){ loadPubs(true); loadHome(true); }
$("pubMore").addEventListener("click", function(){ loadPubs(false); });
$("homeMore").addEventListener("click", function(){ loadHome(false); });

function ytBlock(p){
  var box = h("div", "yt"), b = h("button", "yt-play"); b.type = "button"; b.setAttribute("aria-label", "Assistir no YouTube");
  b.innerHTML = '<span class="yt-ic">▶</span><span class="yt-tx">Toque para assistir</span>';
  b.addEventListener("click", function(){
    var f = document.createElement("iframe");
    f.src = "https://www.youtube-nocookie.com/embed/" + p.youtube + "?autoplay=1&rel=0"; f.title = p.titulo || "Vídeo do YouTube";
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.loading = "lazy"; f.referrerPolicy = "strict-origin-when-cross-origin";
    box.innerHTML = ""; box.appendChild(f);
  });
  box.appendChild(b); return box;
}
function mediaOf(p){
  var url = p.arquivo ? pubFileUrl(p.arquivo) : "";
  if (p.youtube) return ytBlock(p);
  if (p.arquivo && /\.jpg$/.test(p.arquivo)) return galeria([url], p.titulo || "Foto de " + p.autor);
  if (p.arquivo && p.tipo !== "audio" && /\.(mp4|webm)$/.test(p.arquivo)) { var v = h("video", "pub-video"); v.controls = true; v.preload = "metadata"; v.setAttribute("playsinline", ""); v.src = url; return v; }
  if (p.arquivo && /\.(mp3|m4a|ogg|webm)$/.test(p.arquivo) && p.tipo === "audio") { var au = h("audio", "pub-audio"); au.controls = true; au.preload = "none"; au.src = url; return au; }
  if (p.arquivo && /\.pdf$/.test(p.arquivo)) {
    var a = h("a", "file-chip pub-file"); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.append(h("span", "file-ic", "📄"), h("span", "file-nm", p.arquivo_nome || "documento.pdf"), h("small", null, "Abrir")); return a;
  }
  if (p.link) {
    var host = ""; try { host = new URL(p.link).hostname.replace(/^www\./, ""); } catch(e){}
    var l = h("a", "file-chip pub-file"); l.href = p.link; l.target = "_blank"; l.rel = "noopener noreferrer nofollow ugc";
    l.append(h("span", "file-ic", "🔗"), h("span", "file-nm", host || p.link), h("small", null, p.link_texto || "Abrir")); return l;
  }
  return null;
}
// Tudo junto na mesma postagem: fotos, vídeos, PDFs, e o link/arquivo que a mídia principal não mostrou
function extrasOf(p){
  var out = [];
  if (p.fotos && p.fotos.length) out.push(galeria(p.fotos.map(pubFileUrl), p.titulo || "Foto"));
  if (p.videos && p.videos.length) {
    var vb = h("div", "pub-videos");
    p.videos.forEach(function(f){ var v = h("video", "pub-video"); v.controls = true; v.preload = "metadata"; v.setAttribute("playsinline", ""); v.src = pubFileUrl(f); vb.appendChild(v); });
    out.push(vb);
  }
  if (p.docs && p.docs.length) {
    var db2 = h("div", "pub-docs");
    p.docs.forEach(function(f, k){ var a = h("a", "file-chip pub-file"); a.href = pubFileUrl(f); a.target = "_blank"; a.rel = "noopener noreferrer"; a.append(h("span", "file-ic", "📄"), h("span", "file-nm", (p.docs_nomes && p.docs_nomes[k]) || "documento.pdf"), h("small", null, "Abrir")); db2.appendChild(a); });
    out.push(db2);
  }
  // quando o post tem YouTube, o arquivo e o link também aparecem; quando tem arquivo, o link também aparece
  if (p.youtube && p.arquivo) { var m2 = mediaOf({ arquivo: p.arquivo, arquivo_nome: p.arquivo_nome, tipo: p.tipo, titulo: p.titulo, autor: p.autor }); if (m2) out.push(m2); }
  if ((p.youtube || p.arquivo) && p.link) { var m3 = mediaOf({ link: p.link, link_texto: p.link_texto }); if (m3) out.push(m3); }
  return out;
}
function renderList(box, st, prefix, vazio){
  if (!box) return;
  box.innerHTML = "";
  if (!st.items.length) {
    var e = h("div", "empty card"); e.append(h("h3", null, st.loaded ? vazio[0] : "Carregando…"), h("p", null, st.loaded ? vazio[1] : "")); box.appendChild(e); return;
  }
  st.items.forEach(function(p){ box.appendChild(renderPub(p, prefix)); });
}
function renderPubs(){
  $("pubMore").hidden = !pub.more; $("homeMore").hidden = !home.more;
  var vis = { items: pub.items.filter(function(p){ return pubFiltro === "all" || p.tipo === pubFiltro || (pubFiltro === "link" && p.tipo === "youtube"); }), loaded: pub.loaded };
  renderList($("pubList"), vis, "", ["Nada por aqui ainda", ""]);
  // Novidades: postagens da Casa e anúncios aprovados, juntos (fixados primeiro, depois do mais novo para o mais antigo)
  var hb = $("homeList"), hf = $("homeFixados"); hb.innerHTML = ""; hf.innerHTML = "";
  var emSecao = function(p){ return MODO === "site" && (p.tipo === "semana" || p.tipo === "livro"); };
  var mix = home.items.filter(function(p){ return !emSecao(p); }).map(function(p){ return { t: p.fixado ? (p.topo_em || p.criado_em) : p.criado_em, f: p.fixado ? 1 : 0, pub: p }; }).concat((typeof of !== "undefined" ? of.items : []).map(function(o){ return { t: o.criado_em, f: 0, of: o }; })).concat((typeof colv !== "undefined" ? colv.casa : []).map(function(c){ return { t: c.criado_em, f: 0, col: c }; }));
  mix.sort(function(a2, b2){ return (b2.f - a2.f) || (a2.t < b2.t ? 1 : a2.t > b2.t ? -1 : 0); });
  mix.forEach(function(x){ (x.f ? hf : hb).appendChild(x.col ? colCard(x.col, true) : x.pub ? renderPub(x.pub, "home-") : ofCard(x.of)); });   // fixadas ficam acima do devocional da semana
  if (MODO === "site") renderSecoes();
  $("secDestaque").hidden = !hf.childNodes.length;
  if (home.focus) { var he = $("home-pub-" + home.focus) || $("sem-pub-" + home.focus) || $("liv-pub-" + home.focus); if (he) { var dt = he.closest("details"); if (dt) dt.open = true; home.focus = ""; he.classList.add("focus"); he.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(function(){ he.classList.remove("focus"); }, 2500); } }
  if (pub.focus) { var fe = $("pub-" + pub.focus); if (fe) { pub.focus = ""; fe.classList.add("focus"); fe.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(function(){ fe.classList.remove("focus"); }, 2400); } }
}
function renderPub(p, prefix){
  var mine = auth.user && p.user_id === uid(), el = h("article", "post" + (p.oficial ? " oficial" : "")); el.id = (prefix || "") + "pub-" + p.id;
  var sub = ago(p.criado_em) + " · " + (p.oficial ? (TIPO_OF[p.tipo] || "📣 Aviso") : p.vip ? "✨ VIP" : (TIPO_PUB[p.tipo] || "Publicação")) + (p.fixado ? " · 📌" : "") + (p.aprovado === false ? " · oculto" : "");
  var top;
  if (p.oficial) top = casaHead(sub); else { top = h("div", "post-top"); var who = h("div", "grow"); who.append(nameLink(mine ? "Você" : p.autor, p.user_id), h("small", null, sub)); top.append(avLink(p.user_id, p.autor), who); }
  // menu ⋯
  var mw = h("div", "pmenu-wrap"), mb = h("button", "pmore", "⋯"); mb.type = "button"; mb.setAttribute("aria-label", "Mais opções"); mb.setAttribute("aria-haspopup", "true");
  var menu = h("div", "pmenu"); menu.hidden = true;
  function mi(label, fn){ var b = h("button", null, label); b.type = "button"; b.addEventListener("click", function(){ menu.hidden = true; fn(); }); menu.appendChild(b); }
  if (mine && !p.oficial && p.texto && podeEditar(p.criado_em)) mi("Editar", function(){ var alvo = el.querySelector(".post-text"); if (alvo) editarInline(alvo, p.texto, 2000, function(v){ return salvarTexto("pubs", p.id, v, function(n){ p.texto = n.texto; p.editado_em = n.editado_em; renderPubs(); }); }); });
  if (mine || auth.admin) mi("Apagar", function(){ if (confirm("Apagar esta publicação?")) deletePub(p); });
  if (auth.admin) {
    mi(p.fixado ? "Desafixar" : "Fixar no topo", function(){ var row = p.fixado ? { fixado: false } : { fixado: true, topo_em: new Date().toISOString() }; sb.from("pubs").update(row).eq("id", p.id).then(function(r){ if (r.error && row.topo_em) return sb.from("pubs").update({ fixado: true }).eq("id", p.id).then(reloadPubs); reloadPubs(); }); });
    if (p.fixado) mi("Subir ao topo", function(){ sb.from("pubs").update({ topo_em: new Date().toISOString() }).eq("id", p.id).then(function(r){ if (r.error) return toast("Falta rodar a atualização v25 no banco."); toast("Subiu ao topo."); reloadPubs(); }); });
     if (p.aprovado === false) mi("Mostrar de novo", function(){ sb.from("pubs").update({ aprovado: true }).eq("id", p.id).then(reloadPubs); }); }
  if (!mine && auth.user) mi("Denunciar", function(){ reportPub(p); });
  if (menu.childNodes.length) { mb.addEventListener("click", function(e){ e.stopPropagation(); var open = menu.hidden; $$(".pmenu").forEach(function(m2){ m2.hidden = true; }); menu.hidden = !open; }); mw.append(mb, menu); top.appendChild(mw); }
  el.appendChild(top);
  if (p.titulo) el.appendChild(h("h3", "pub-title", p.titulo));
  if (p.texto) { var ptx = h("p", "post-text"); var fr = richText(prefix === "sem-" ? semRodape(p.texto) : p.texto); ptx.appendChild(p.oficial ? linkify(fr) : fr); el.appendChild(ptx); if (prefix === "sem-") el.appendChild(colapsavel(el)); }
  if (prefix === "sem-") el.appendChild(contatoBotoes());
  if (p.oficial && p.tipo === "parceiro") el.appendChild(h("p", "ad-note", "Indicação de parceiro (publicidade). Confira sempre antes de contratar."));
  var m = mediaOf(p); if (m) el.appendChild(m);
  extrasOf(p).forEach(function(x){ el.appendChild(x); });
  var likes = pub.likes[p.id] || [], liked = auth.user && likes.indexOf(uid()) > -1, cm = pub.cmts[p.id] || [];
  if (likes.length || cm.length) {
    var cnt = h("div", "post-count"); cnt.append(h("span", null, likes.length ? "♥ " + likes.length + (likes.length === 1 ? " curtida" : " curtidas") : ""));
    var cb = h("button", null, cm.length ? cm.length + (cm.length === 1 ? " comentário" : " comentários") : ""); cb.type = "button"; cb.addEventListener("click", function(){ pub.open[p.id] = !pub.open[p.id]; updatePub(p); }); cnt.appendChild(cb); el.appendChild(cnt);
  }
  var acts = h("div", "post-acts");
  var lk = actBtn(liked ? "Curtiu" : "Curtir", "i-heart", function(){ togglePubLike(p); }, liked ? "liked" : ""); lk.setAttribute("aria-pressed", !!liked);
  acts.append(lk, actBtn("Comentar", "i-chat", function(){ pub.open[p.id] = !pub.open[p.id]; updatePub(p); }), h("span", "sp"), igBtn(function(){ return { tag: p.oficial ? "Da Casa" : "Prateleira", title: p.titulo || (p.texto || "").split("\n")[0].slice(0, 70) || "Publicação da comunidade", body: p.titulo ? (p.texto || "") : (p.texto || "").slice(70), nome: p.oficial ? "Café, Graça & Fralda" : p.autor, url: pubUrl(p), img: pubImgUrl(p), wa: "https://wa.me/?text=" + encodeURIComponent(pubShareText(p)) }; }, "ig-b sh-b", "i-share", "Compartilhar"));
  el.appendChild(acts);
  if (pub.open[p.id] || cm.length) el.appendChild(renderPubCmts(p, cm, !!pub.open[p.id]));
  return el;
}
function renderPubCmts(p, cm, open){
  var box = h("div", "post-cmts"), list = open ? cm : cm.slice(-1);
  if (!open && cm.length > 1) { var all = h("button", "link", "Ver todos os " + cm.length + " comentários"); all.type = "button"; all.style.cssText = "font-size:13px;font-weight:500;color:var(--muted);text-decoration:none;justify-self:start"; all.addEventListener("click", function(){ pub.open[p.id] = true; renderPubs(); }); box.appendChild(all); }
  list.forEach(function(c){
    var row = h("div", "post-cmt"), body = h("div"), pp = h("p");
    pp.append(c.user_id ? nameLink(auth.user && c.user_id === uid() ? "Você" : c.nome, c.user_id) : h("b", null, c.nome), richText(c.texto)); pp.appendChild(h("small", "c-time", ago(c.criado_em) + (c.editado_em ? " · editado" : "")));
    if (auth.user && c.user_id === uid() && podeEditar(c.criado_em)) { var ce = h("button", "link", "Editar"); ce.type = "button"; ce.addEventListener("click", function(){ editarInline(pp, c.texto, 600, function(v){ return salvarTexto("pub_comentarios", c.id, v, function(n){ c.texto = n.texto; c.editado_em = n.editado_em; renderPubs(); }); }); }); pp.appendChild(ce); }
    if (auth.user && c.user_id && c.user_id !== uid() && c.nome) pp.appendChild(botaoResponder(p.id, c, pub.open, function(){ updatePub(p); }));
    if (open && auth.user && (c.user_id === uid() || auth.admin)) {
      var d = h("button", "link", "Apagar"); d.type = "button";
      d.addEventListener("click", function(){ sb.from("pub_comentarios").delete().eq("id", c.id).then(function(r){ if (r.error) return toast("Não foi possível apagar."); pub.cmts[p.id] = pub.cmts[p.id].filter(function(x){ return x.id !== c.id; }); renderPubs(); }); });
      pp.appendChild(d);
    }
    body.appendChild(pp); row.append(avLink(c.user_id, c.nome), body); box.appendChild(row);
  });
  if (open) {
    if (!auth.user) { var lg = h("p", "hint", "Quer comentar? Entre com o Google ou com o e-mail. Para só ler, é só continuar por aqui. "); var lb2 = h("button", "btn btn-ghost btn-sm", "Entrar para comentar"); lb2.type = "button"; lb2.addEventListener("click", function(){ if (typeof MODO !== "undefined" && MODO === "site") { auth.convite = true; applyAuthUI(); } else auth.signIn(); }); lg.appendChild(lb2); box.appendChild(lg); return box; }
    var f = h("form", "post-cmt-form"), inp = h("input"); inp.placeholder = "Escreva um comentário…"; inp.maxLength = 600; inp.setAttribute("aria-label", "Comentário");
    var send = h("button", "cm-send", "↑"); send.type = "submit"; send.setAttribute("aria-label", "Enviar comentário"); f.append(avSpan(uid(), auth.name(), "avatar me-av"), inp, send);
    if (respostaPara[p.id]) { var rn = respostaPara[p.id]; setTimeout(function(){ aplicaResposta(inp, rn, p.id); }, 0); }   // igual ao da Mesa
    f.addEventListener("submit", function(e){
      e.preventDefault(); var t = inp.value.trim(); if (!t) return; send.disabled = true;
      sb.from("pub_comentarios").insert({ pub_id: p.id, texto: t }).select("id,pub_id,user_id,nome,texto,criado_em,editado_em").then(function(r){
        if (r.error || !r.data || !r.data.length) { send.disabled = false; return toast(String(r.error && r.error.message || "").indexOf("muito_rapido") > -1 ? "Calma! Muitos comentários em pouco tempo." : "Não foi possível comentar agora."); }
        pub.cmts[p.id].push(r.data[0]); renderPubs();
      });
    });
    box.appendChild(f);
  }
  return box;
}
function updatePub(p){
  var done = false;
  ["", "home-", "sem-", "liv-"].forEach(function(pre){ var old = $(pre + "pub-" + p.id); if (old) { done = swapMidia(old, renderPub(p, pre)) || done; } });
  if (!done) renderPubs();
}
function togglePubLike(p){
  if (!auth.user) return needLogin("Entre com o Google para curtir.");
  var l = pub.likes[p.id] = pub.likes[p.id] || [], i = l.indexOf(uid());
  if (i > -1) { l.splice(i, 1); updatePub(p); sb.from("pub_curtidas").delete().eq("pub_id", p.id).eq("user_id", uid()).then(function(r){ if (r.error) { l.push(uid()); updatePub(p); } }); }
  else { l.push(uid()); updatePub(p); document.querySelectorAll("#pub-" + p.id + " .post-acts .liked, #home-pub-" + p.id + " .post-acts .liked").forEach(function(x){ x.classList.add("pop"); }); sb.from("pub_curtidas").insert({ pub_id: p.id }).then(function(r){ if (r.error) { var j = l.indexOf(uid()); if (j > -1) l.splice(j, 1); updatePub(p); } }); }
}
function deletePub(p){
  var arqs = [p.arquivo].concat(p.fotos || [], p.videos || [], p.docs || []).filter(function(f, k, arr){ return f && arr.indexOf(f) === k; });
  var rm = arqs.length ? sb.storage.from("prateleira").remove(arqs) : Promise.resolve();
  Promise.resolve(rm).then(function(){ return sb.from("pubs").delete().eq("id", p.id); }).then(function(r){
    if (r && r.error) return toast("Não foi possível apagar.");
    pub.items = pub.items.filter(function(x){ return x.id !== p.id; }); home.items = home.items.filter(function(x){ return x.id !== p.id; }); renderPubs(); toast("Publicação apagada.");
  });
}
function reportPub(p){
  if (!confirm("Denunciar esta publicação? Ela some se outras pessoas também denunciarem, e a equipe revisa.")) return;
  sb.from("pub_denuncias").insert({ pub_id: p.id }).then(function(r){
    if (r.error && String(r.error.message || "").indexOf("duplicate") < 0) return toast("Não foi possível denunciar agora.");
    toast("Obrigado. Vamos olhar com cuidado.");
  });
}
document.addEventListener("click", function(){ $$(".pmenu").forEach(function(m){ m.hidden = true; }); });

viewHooks.prateleira = function(sub){ if (sub !== "devocional") { renderDestaque(); if (!pub.loaded) loadPubs(true); } };
viewHooks.inicio = function(){ if (deepLink.tipo === "pub") { home.focus = deepLink.id; deepLink = { tipo: "", id: "" }; if (home.loaded) renderPubs(); } renderDestaque(); if (!home.loaded) loadHome(true); else loadHomeMesa(); };
auth.on(function(){ pubSync(); if (isShown("prateleira") && currentSub("prateleira") !== "devocional") loadPubs(true); if (isShown("inicio")) loadHome(true); });
pubSync();

filterChips("pubFilters", function(f){ pubFiltro = f; renderPubs(); });
