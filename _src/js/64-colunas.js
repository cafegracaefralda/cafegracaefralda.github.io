// Colunas: textos longos de parceiros da Casa (pastores, igrejas e profissionais).
// O parceiro é cadastrado pela administração pelo e-mail; ao entrar com aquele e-mail, o acesso já vale (auth.parceiro).
var colv = { items: [], parc: {}, porUser: {}, loaded: false, filtro: "", autor: "", full: {}, tok: 0, casa: [] };
var PARC_TIPO = { pastor: "Pastor(a)", igreja: "Igreja", profissional: "Profissional" };

function parcRegistra(p){ if (!p) return; colv.parc[p.id] = p; if (p.user_id) colv.porUser[p.user_id] = p; }
function parcLinha(p){ return [p && p.titulo, p && p.igreja].filter(Boolean).join(" · "); }
function colCapa(path){ return path && typeof pubFileUrl === "function" ? pubFileUrl(path) : ""; }
function colMinutos(t){ return Math.max(1, Math.round(String(t || "").trim().split(/\s+/).length / 180)); }
function colUrl(c){ return SITE_URL + "#coluna/" + c.id; }
function colDataBr(iso){ try { return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }); } catch(e){ return ""; } }
function seloMini(){ var s = h("span", "selo-mini", "✓"); s.title = "Parceiro da Casa"; s.setAttribute("aria-label", "Parceiro da Casa"); return s; }

// quem é parceiro: carrega o cadastro público (sem e-mail)
function colCarregaParceiros(){
  if (!sb) return Promise.resolve();
  return sb.from("parceiros").select("id,user_id,tipo,nome,titulo,igreja,foco,bio,instagram,whatsapp").then(function(r){
    if (r.error || !r.data) return; colv.parc = {}; colv.porUser = {}; r.data.forEach(parcRegistra);
    if (auth.parceiro) parcRegistra(auth.parceiro);
  });
}
function colCarregaLista(){
  if (!sb) return Promise.resolve();
  var tok = ++colv.tok;
  return sb.from("colunas").select("id,parceiro_id,user_id,titulo,resumo,capa,publicada,criado_em,editado_em").order("criado_em", { ascending: false }).limit(60).then(function(r){
    if (tok !== colv.tok) return;
    colv.loaded = true; colv.erro = !!r.error; colv.items = r.error ? [] : (r.data || []);
  });
}

// ----- cartão (lista e A Casa) -----
function colAutorLinha(p){
  var d = h("div", "col-by");
  if (!p) { d.textContent = "Café, Graça & Fralda"; return d; }
  var n = h("a", "col-by-nome", p.nome); n.href = "#autor/" + p.id; n.append(" ", seloMini()); d.appendChild(n);
  var l = parcLinha(p); if (l) d.appendChild(h("span", null, l));
  return d;
}
function colCard(c, naCasa){
  var p = colv.parc[c.parceiro_id], el = h("article", "col-card" + (naCasa ? " na-casa" : "")); el.id = (naCasa ? "casa-" : "") + "col-" + c.id;
  var capa = colCapa(c.capa);
  if (capa) { var im = h("img", "col-capa-img"); im.src = capa; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", function(){ im.remove(); }); var al = h("a", "col-capa-link"); al.href = "#coluna/" + c.id; al.appendChild(im); el.appendChild(al); }
  var corpo = h("div", "col-corpo");
  if (naCasa) corpo.appendChild(h("span", "col-tag", "Parceiro"));
  corpo.appendChild(colAutorLinha(p));
  var t = h("h3", null); var ta = h("a", null, c.titulo); ta.href = "#coluna/" + c.id; t.appendChild(ta); corpo.appendChild(t);
  if (c.resumo) corpo.appendChild(h("p", "col-resumo", c.resumo));
  var rod = h("div", "col-rodape"); var ler = h("a", "btn btn-ghost btn-sm", "Ler"); ler.href = "#coluna/" + c.id;
  rod.append(ler, h("small", null, ago(c.criado_em) + (c.publicada === false ? " · rascunho" : "")));
  corpo.appendChild(rod); el.appendChild(corpo);
  return el;
}

// ----- tela -----
function colRender(){
  var grid = $("colGrid"); grid.innerHTML = "";
  var euParc = !!auth.parceiro;
  $("colEscrever").hidden = !euParc;
  // chips de autores
  var chips = $("colChips"); chips.innerHTML = "";
  var ids = {}; colv.items.forEach(function(c){ if (c.publicada !== false) ids[c.parceiro_id] = 1; });
  var lista = Object.keys(ids).filter(function(i){ return colv.parc[i]; });
  chips.hidden = lista.length < 2 || !!colv.autor;
  if (!chips.hidden) {
    var todos = h("button", "chip", "Todos"); todos.type = "button"; todos.setAttribute("aria-pressed", !colv.filtro); todos.addEventListener("click", function(){ colv.filtro = ""; colRender(); }); chips.appendChild(todos);
    lista.forEach(function(i){ var b = h("button", "chip", colv.parc[i].nome); b.type = "button"; b.setAttribute("aria-pressed", colv.filtro === i); b.addEventListener("click", function(){ colv.filtro = i; colRender(); }); chips.appendChild(b); });
  }
  // cartão do autor (página do autor)
  var ab = $("colAutorBox"); ab.innerHTML = ""; ab.hidden = !colv.autor;
  if (colv.autor && colv.parc[colv.autor]) ab.appendChild(colAutorCard(colv.parc[colv.autor], true));
  // minhas colunas (rascunhos e publicadas)
  var mb = $("colMinhas"); mb.innerHTML = ""; mb.hidden = true;
  var minhas = colv.items.filter(function(c){ return c.user_id === uid(); });
  if (euParc && minhas.length && !colv.autor) {
    mb.hidden = false; mb.appendChild(h("span", "label", "Minhas publicações"));
    minhas.forEach(function(c){
      var row = h("div", "col-minha"), tx = h("div"); tx.append(h("b", null, c.titulo), h("small", null, (c.publicada ? "Publicada " : "Rascunho ") + ago(c.criado_em)));
      var ed = h("button", "btn btn-ghost btn-sm", "Editar"); ed.type = "button"; ed.addEventListener("click", function(){ colEditar(c.id); });
      var ver = h("a", "btn btn-ghost btn-sm", "Abrir"); ver.href = "#coluna/" + c.id;
      row.append(tx, ver, ed); mb.appendChild(row);
    });
  }
  var vis = colv.items.filter(function(c){ return c.publicada !== false && (!colv.autor || c.parceiro_id === colv.autor) && (!colv.filtro || c.parceiro_id === colv.filtro); });
  if (!vis.length) {
    var e = h("div", "empty card"); e.append(h("h3", null, colv.erro ? "Em breve" : colv.loaded ? "Ainda não há publicações" : "Carregando…"), h("p", null, colv.erro ? "Esta área está sendo preparada." : colv.loaded ? "Quando um parceiro da Casa publicar, aparece aqui." : ""));
    grid.appendChild(e); return;
  }
  vis.forEach(function(c){ grid.appendChild(colCard(c)); });
}
function colAutorCard(p, grande){
  var d = h("div", "col-autor-card" + (grande ? " grande" : "")), av = h("span", "avatar", initial(p.nome)); if (p.user_id) avTag(av, p.user_id);
  var tx = h("div", "col-autor-tx"), n = h("b", null, p.nome); n.appendChild(seloMini()); tx.appendChild(n);
  var l = parcLinha(p); if (l) tx.appendChild(h("small", null, l));
  if (p.foco) tx.appendChild(h("small", null, "Foco: " + p.foco));
  if (p.bio) tx.appendChild(h("p", null, p.bio));
  var lk = h("div", "col-autor-links");
  if (p.instagram) { var ig = h("a", "btn btn-ghost btn-sm", "Instagram"); ig.href = "https://instagram.com/" + String(p.instagram).replace(/^@/, "").replace(/[^\w.]/g, ""); ig.target = "_blank"; ig.rel = "noopener noreferrer"; lk.appendChild(ig); }
  if (p.whatsapp) { var wa = h("a", "btn btn-wa btn-sm", "WhatsApp"); wa.href = "https://wa.me/" + p.whatsapp; wa.target = "_blank"; wa.rel = "noopener noreferrer"; lk.appendChild(wa); }
  if (!grande) { var vc = h("a", "btn btn-ghost btn-sm", "Ver tudo de " + p.nome.split(" ").slice(0, 2).join(" ")); vc.href = "#autor/" + p.id; lk.appendChild(vc); }
  if (lk.childNodes.length) tx.appendChild(lk);
  d.append(av, tx); return d;
}

// ----- leitura -----
function colTexto(t){
  var frag = document.createDocumentFragment();
  String(t || "").replace(/\r/g, "").split(/\n{2,}/).forEach(function(par){
    par = par.trim(); if (!par) return; var el;
    if (/^#\s+/.test(par)) el = h("h3", "col-sub", par.replace(/^#\s+/, ""));
    else if (/^>\s?/.test(par)) { el = h("blockquote", "col-cita"); el.appendChild(richText(par.replace(/^>\s?/gm, ""))); }
    else { el = h("p"); el.appendChild(richText(par)); el.innerHTML = el.innerHTML.replace(/\n/g, "<br>"); }
    frag.appendChild(el);
  });
  return frag;
}
function colAbrir(id){
  $("colLista").hidden = true; var box = $("colLeitor"); box.hidden = false; box.innerHTML = ""; box.appendChild(h("p", "muted", "Carregando…"));
  window.scrollTo({ top: 0 });
  Promise.all([
    sb.from("colunas").select("id,parceiro_id,user_id,titulo,resumo,texto,capa,publicada,criado_em,editado_em").eq("id", id).maybeSingle(),
    sb.from("coluna_curtidas").select("user_id").eq("coluna_id", id),
    sb.from("coluna_comentarios").select("id,user_id,nome,texto,criado_em").eq("coluna_id", id).order("criado_em", { ascending: true })
  ]).then(function(r){
    var c = r[0].data; if (!c) { box.innerHTML = ""; var e = h("div", "empty card"); e.append(h("h3", null, "Publicação não encontrada"), h("p", null, "Ela pode ter sido retirada.")); var v = h("a", "btn btn-terra", "Ver os parceiros"); v.href = "#parceiros"; e.appendChild(v); box.appendChild(e); return; }
    colv.full[id] = c; colLeitura(c, (r[1].data || []).map(function(x){ return x.user_id; }), r[2].data || []);
  });
}
function colLeitura(c, curtidas, cms){
  var box = $("colLeitor"); box.innerHTML = ""; var p = colv.parc[c.parceiro_id];
  var topo = h("a", "col-voltar", "← Parceiros"); topo.href = "#parceiros"; box.appendChild(topo);
  var capa = colCapa(c.capa); if (capa) { var im = h("img", "col-hero"); im.src = capa; im.alt = ""; im.addEventListener("error", function(){ im.remove(); }); box.appendChild(im); }
  box.appendChild(h("h1", "col-titulo", c.titulo));
  var meta = h("div", "col-meta"); meta.append(p ? p.nome : "Café, Graça & Fralda", " · ", colDataBr(c.criado_em), " · ", colMinutos(c.texto) + " min de leitura"); if (c.publicada === false) meta.append(" · rascunho");
  box.appendChild(meta);
  var corpo = h("div", "col-texto"); corpo.appendChild(colTexto(c.texto)); box.appendChild(corpo);
  if (c.editado_em) box.appendChild(h("small", "muted", "Editada em " + colDataBr(c.editado_em)));
  if (p) box.appendChild(colAutorCard(p, false));
  // ações
  var meu = curtidas.indexOf(uid()) > -1, acts = h("div", "post-acts col-acts-bar");
  var lk = actBtn(meu ? "Curtiu" : "Curtir", "i-heart", function(){
    if (!auth.user) return;
    var i = curtidas.indexOf(uid());
    if (i > -1) { curtidas.splice(i, 1); colLeitura(c, curtidas, cms); sb.from("coluna_curtidas").delete().eq("coluna_id", c.id).eq("user_id", uid()).then(function(x){ if (x.error) { curtidas.push(uid()); colLeitura(c, curtidas, cms); } }); }
    else { curtidas.push(uid()); colLeitura(c, curtidas, cms); sb.from("coluna_curtidas").insert({ coluna_id: c.id }).then(function(x){ if (x.error) { curtidas.splice(curtidas.indexOf(uid()), 1); colLeitura(c, curtidas, cms); } }); }
  }, meu ? "liked" : ""); lk.setAttribute("aria-pressed", meu);
  var cap = capa;
  var sh = igBtn(function(){ return { tag: "Parceiro", title: c.titulo, body: c.resumo || String(c.texto || "").slice(0, 160), nome: p ? p.nome : "", url: colUrl(c), img: cap, wa: waLink("*" + c.titulo + "*\n" + (p ? "Publicação de " + p.nome + " no Café, Graça & Fralda.\n" : "") + "\nLeia: " + colUrl(c), "") }; }, "ig-b sh-b", "i-share", "Compartilhar");
  acts.append(lk, h("span", "sp"), sh);
  if (c.user_id === uid()) { var ed = h("button", "btn btn-ghost btn-sm", "Editar publicação"); ed.type = "button"; ed.addEventListener("click", function(){ colEditar(c.id); }); acts.insertBefore(ed, acts.querySelector(".sp")); }
  box.appendChild(acts);
  box.appendChild(h("div", "post-count col-conta", curtidas.length ? (curtidas.length === 1 ? "1 curtida" : curtidas.length + " curtidas") : "Seja a primeira pessoa a curtir"));
  // comentários
  var cb = h("section", "post-cmts col-cmts"); cb.appendChild(h("h3", null, cms.length ? (cms.length === 1 ? "1 comentário" : cms.length + " comentários") : "Comentários"));
  cms.forEach(function(m){
    var row = h("div", "post-cmt"), body = h("div"), pp = h("p"); pp.append(nameLink(m.user_id === uid() ? "Você" : m.nome, m.user_id), richText(m.texto)); pp.appendChild(h("small", "c-time", ago(m.criado_em)));
    if (auth.user && m.user_id !== uid() && m.nome) { var rp = h("button", "link", "Responder"); rp.type = "button"; rp.setAttribute("aria-label", "Responder " + m.nome); rp.addEventListener("click", function(){ var ip = document.querySelector("#colLeitor .post-cmt-form input"); if (ip) aplicaResposta(ip, m.nome, c.id); }); pp.appendChild(rp); }
    if (m.user_id === uid() || c.user_id === uid() || auth.admin) {
      var d = h("button", "link", "Apagar"); d.type = "button";
      d.addEventListener("click", function(){ sb.from("coluna_comentarios").delete().eq("id", m.id).then(function(x){ if (x.error) return toast("Não foi possível apagar."); var j = cms.indexOf(m); if (j > -1) cms.splice(j, 1); colLeitura(c, curtidas, cms); }); });
      pp.appendChild(d);
    }
    body.appendChild(pp); row.append(avLink(m.user_id, m.nome), body); cb.appendChild(row);
  });
  var f = h("form", "post-cmt-form"), inp = h("input"); inp.placeholder = "Escreva um comentário…"; inp.maxLength = 600; inp.setAttribute("aria-label", "Comentário");
  var send = h("button", "cm-send", "↑"); send.type = "submit"; send.setAttribute("aria-label", "Enviar comentário"); f.append(avSpan(uid(), auth.name(), "avatar me-av"), inp, send);
  f.addEventListener("submit", function(e){
    e.preventDefault(); var t = inp.value.trim(); if (!t || c.publicada === false) return; send.disabled = true;
    sb.from("coluna_comentarios").insert({ coluna_id: c.id, texto: t }).select("id,user_id,nome,texto,criado_em").then(function(x){
      send.disabled = false; if (x.error || !x.data || !x.data[0]) return toast("Não foi possível comentar agora.");
      cms.push(x.data[0]); colLeitura(c, curtidas, cms);
    });
  });
  cb.appendChild(f); box.appendChild(cb);
}
function colFecharLeitura(){ $("colLeitor").hidden = true; $("colLista").hidden = false; }

// ----- escrever / editar -----
var colEd = { id: "", capa: "", capaBlob: null, capaUrl: "" };
function colContaPalavras(){ var n = $("col-texto").value.trim() ? $("col-texto").value.trim().split(/\s+/).length : 0; $("col-conta").textContent = n + (n === 1 ? " palavra" : " palavras") + (n ? " · " + colMinutos($("col-texto").value) + " min de leitura" : ""); }
$("col-texto").addEventListener("input", function(){ colContaPalavras(); try { localStorage.setItem("cgf-col-rascunho", JSON.stringify({ t: $("col-titulo").value, r: $("col-resumo").value, x: $("col-texto").value })); } catch(e){} });
function colCapaMostra(){ var im = $("col-capa-img"), u = colEd.capaUrl || colCapa(colEd.capa); im.hidden = !u; if (u) im.src = u; $("col-capa-x").hidden = !u; $("col-capa-btn").textContent = u ? "Trocar foto" : "Escolher foto"; }
function colNova(){
  colEd = { id: "", capa: "", capaBlob: null, capaUrl: "" }; $("colDlgTitulo").textContent = "Nova publicação";
  var rasc = null; try { rasc = JSON.parse(localStorage.getItem("cgf-col-rascunho") || "null"); } catch(e){}
  $("col-titulo").value = rasc ? rasc.t || "" : ""; $("col-resumo").value = rasc ? rasc.r || "" : ""; $("col-texto").value = rasc ? rasc.x || "" : "";
  setStatus($("colStatus"), ""); colCapaMostra(); colContaPalavras(); $("colunaDlg").showModal();
}
function colEditar(id){
  var c = colv.full[id]; var ir = function(c){
    colEd = { id: c.id, capa: c.capa || "", capaBlob: null, capaUrl: "" }; $("colDlgTitulo").textContent = "Editar publicação";
    $("col-titulo").value = c.titulo; $("col-resumo").value = c.resumo || ""; $("col-texto").value = c.texto; setStatus($("colStatus"), ""); colCapaMostra(); colContaPalavras(); $("colunaDlg").showModal();
  };
  if (c && c.texto) return ir(c);
  sb.from("colunas").select("id,parceiro_id,user_id,titulo,resumo,texto,capa,publicada,criado_em,editado_em").eq("id", id).maybeSingle().then(function(r){ if (r.data) { colv.full[id] = r.data; ir(r.data); } });
}
$("colEscrever").addEventListener("click", colNova);
$("colFecha").addEventListener("click", function(){ $("colunaDlg").close(); });
$("col-capa-btn").addEventListener("click", function(){ $("col-capa-in").click(); });
$("col-capa-x").addEventListener("click", function(){ colEd.capa = ""; colEd.capaBlob = null; colEd.capaUrl = ""; colCapaMostra(); });
$("col-capa-in").addEventListener("change", function(){
  var f = this.files && this.files[0]; this.value = ""; if (!f) return;
  shrinkPhoto(f).then(function(b){ colEd.capaBlob = b; colEd.capaUrl = URL.createObjectURL(b); colCapaMostra(); }, function(){ toast("Não foi possível usar essa foto."); });
});
function colSalvar(publicar){
  var st = $("colStatus"), titulo = $("col-titulo").value.trim(), resumo = $("col-resumo").value.trim(), texto = $("col-texto").value.trim();
  if (titulo.length < 3) return setStatus(st, "Escreva um título.", "err");
  if (texto.length < 20) return setStatus(st, "O texto está curto demais.", "err");
  if (!auth.parceiro && !colEd.id) return setStatus(st, "Só parceiros da Casa publicam aqui.", "err");
  $("colPublicar").disabled = $("colRascunho").disabled = true; setStatus(st, "Salvando…");
  var capaPath = colEd.capa || null, up = Promise.resolve();
  if (colEd.capaBlob) { capaPath = uid() + "/" + newUuid() + ".jpg"; up = sb.storage.from("prateleira").upload(capaPath, colEd.capaBlob, { contentType: "image/jpeg", upsert: false }).then(function(u){ if (u && u.error) throw new Error("capa"); }); }
  up.then(function(){
    var row = { titulo: titulo, resumo: resumo || null, texto: texto, capa: capaPath, publicada: !!publicar };
    if (colEd.id) return sb.from("colunas").update(row).eq("id", colEd.id).select("id").maybeSingle();
    row.parceiro_id = auth.parceiro.id; return sb.from("colunas").insert(row).select("id").maybeSingle();
  }).then(function(r){
    $("colPublicar").disabled = $("colRascunho").disabled = false;
    if (r.error) return setStatus(st, String(r.error.message || "").indexOf("muito_rapido") > -1 ? "Calma! Muitas publicações em pouco tempo." : "Não foi possível salvar agora. Tente de novo.", "err");
    try { localStorage.removeItem("cgf-col-rascunho"); } catch(e){}
    $("colunaDlg").close(); toast(publicar ? "Publicado." : "Rascunho salvo."); colv.full = {};
    var d = Array.isArray(r.data) ? r.data[0] : r.data, id = d && d.id; colCarregaLista().then(function(){ if (id && publicar) go("coluna/" + id); else { if (!isShown("colunas")) go("parceiros"); colRender(); } });
    if (typeof loadHome === "function") loadHome(true);
  }).catch(function(){ $("colPublicar").disabled = $("colRascunho").disabled = false; setStatus(st, "Não foi possível enviar a capa. Tente outra foto.", "err"); });
}
$("colForm").addEventListener("submit", function(e){ e.preventDefault(); colSalvar(true); });
$("colRascunho").addEventListener("click", function(){ colSalvar(false); });

// ----- entrada pela rota -----
// O endereço manda: #coluna/<id> abre a leitura, #autor/<id> mostra as colunas da pessoa, #colunas é a lista.
viewHooks.colunas = function(){
  if (!auth.user || !sb) return;
  deepLink = { tipo: "", id: "" };
  var mc = /^#coluna\/([0-9a-f-]{36})/i.exec(location.hash), ma = /^#autor\/([0-9a-f-]{36})/i.exec(location.hash);
  if (mc && colv.aberta === mc[1] && !$("colLeitor").hidden) return;            // já está aberta: o aviso de login repetido não recarrega
  colv.aberta = mc ? mc[1] : "";
  colCarregaParceiros().then(colCarregaLista).then(function(){
    if (colv.aberta) { colv.autor = ""; return colAbrir(colv.aberta); }
    colFecharLeitura(); colv.autor = ma ? ma[1] : ""; if (!ma) colv.filtro = ""; colRender();
  });
};
auth.on(function(){ if (auth.user && isShown("colunas")) viewHooks.colunas(); });

// ----- A Casa: as colunas mais recentes aparecem em Novidades -----
function loadHomeColunas(){
  if (!sb || !auth.user) return;
  Promise.all([colCarregaParceiros(), sb.from("colunas").select("id,parceiro_id,user_id,titulo,resumo,capa,publicada,criado_em").eq("publicada", true).order("criado_em", { ascending: false }).limit(3)]).then(function(r){
    var q = r[1]; colv.casa = q && !q.error && q.data ? q.data : []; if (typeof renderPubs === "function") renderPubs();
  });
}
