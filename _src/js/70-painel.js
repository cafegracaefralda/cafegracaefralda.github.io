// Painel (só administradores): inscritos nos devocionais e indicações enviadas para aprovar.
var panel = { subs: [], members: [] };

function loadSubs(){
  sb.from("inscritos").select("nome,email,whatsapp,criado_em").order("criado_em", { ascending: false }).limit(500).then(function(r){
    panel.subs = r.data || [];
    $("pSubCount").textContent = panel.subs.length + (panel.subs.length === 1 ? " inscrito" : " inscritos");
    var tb = $("pSubs"); tb.innerHTML = "";
    panel.subs.forEach(function(s){
      var tr = h("tr"); [s.nome, s.email, s.whatsapp, fmtDate.format(new Date(s.criado_em)).replace(".", "")].forEach(function(v){ tr.appendChild(h("td", null, v)); });
      tb.appendChild(tr);
    });
  });
}
function loadMembros(){
  sb.rpc("membros_contatos").then(function(r){
    panel.members = r.data || [];
    var comZap = panel.members.filter(function(m){ return m.whatsapp; }).length;
    $("pMemCount").textContent = panel.members.length + (panel.members.length === 1 ? " membro" : " membros") + " · " + comZap + " com WhatsApp";
    var tb = $("pMembers"); tb.innerHTML = "";
    panel.members.forEach(function(m){
      var tr = h("tr"), z = h("td");
      if (m.whatsapp) { var a = h("a", "link", m.whatsapp); a.href = "https://wa.me/" + m.whatsapp; a.target = "_blank"; a.rel = "noopener"; z.appendChild(a); } else z.textContent = "—";
      tr.append(h("td", null, m.nome), h("td", null, m.email || ""), z, h("td", null, fmtDate.format(new Date(m.desde)).replace(".", "")));
      tb.appendChild(tr);
    });
  });
}
$("copyMemMails").addEventListener("click", function(){ copyText(panel.members.map(function(m){ return m.email; }).filter(Boolean).join(", "), "E-mails copiados"); });
$("copyMemPhones").addEventListener("click", function(){ copyText(panel.members.map(function(m){ return m.whatsapp; }).filter(Boolean).join("\n"), "WhatsApps copiados"); });
function modItem(table, it, extra){
  var el = h("div", "mod-item" + (it.aprovado ? "" : " off")), body = h("div");
  body.append(h("small", null, it.nome + (extra ? " · " + extra : "") + " · " + ago(it.criado_em) + (it.aprovado ? "" : " · oculto")), h("p", null, it.texto));
  var act = h("div", "confirm"), hide = h("button", "btn btn-ghost btn-sm", it.aprovado ? "Ocultar" : "Mostrar"), del = h("button", "btn btn-ghost btn-sm", "Excluir"); hide.type = del.type = "button";
  hide.addEventListener("click", function(){ sb.from(table).update({ aprovado: !it.aprovado }).eq("id", it.id).then(loadMod); });
  del.addEventListener("click", function(){ del.textContent = "Confirmar?"; del.onclick = function(){ sb.from(table).delete().eq("id", it.id).then(loadMod); }; });
  act.append(hide, del);
  if (it.cartao) { var cb = h("button", "btn btn-wa btn-sm", "Cartão + WhatsApp"); cb.type = "button"; cb.addEventListener("click", function(){ abrirCartao(it.cartao); }); act.insertBefore(cb, act.firstChild); }
  el.append(body, act); return el;
}
var indFiltro = "espera", indDados = [];
function indChip(txt, cls){ return h("span", "ind-chip " + cls, txt); }
function indCard(x){
  var el = h("article", "ind-card" + (x.aprovado ? "" : " espera"));
  var topo = h("div", "ind-topo"); topo.append(h("h3", null, x.nome), indChip(x.aprovado ? "Publicada" : "Aguardando", x.aprovado ? "ok" : "wait")); el.appendChild(topo);
  el.appendChild(h("p", "ind-sub", [x.especialidade, x.categoria].filter(Boolean).join(" · ")));
  var dl = h("dl", "ind-dados");
  function lin(k, v){ if (!v) return; var dt = h("dt", null, k), dd = h("dd"); if (v.nodeType) dd.appendChild(v); else dd.textContent = v; dl.append(dt, dd); }
  lin("Onde", x.onde); lin("Atendimento", x.atendimento); lin("Como conheceu", x.como_conheceu);
  lin("Plano", x.plano === "plano" ? "Aceita: " + (x.planos || "plano de saúde") : "Particular");
  if (x.contato) { var d = String(x.contato).replace(/\D/g, ""), a = h("a", "link", x.contato); a.target = "_blank"; a.rel = "noopener noreferrer"; a.href = d.length >= 10 && String(x.contato).charAt(0) !== "@" ? "https://wa.me/" + (d.length <= 11 ? "55" + d : d) : (String(x.contato).charAt(0) === "@" ? "https://instagram.com/" + String(x.contato).slice(1) : "#"); lin("Contato", a); }
  lin("Indicado por", x.autor + " · " + ago(x.criado_em));
  el.appendChild(dl);
  if (x.porque) el.appendChild(h("blockquote", "ind-porque", "“" + x.porque + "”"));
  var ac = h("div", "ind-acoes");
  var principal = btnAct(x.aprovado ? "Ocultar" : "Aprovar e publicar", function(){ sb.from("indicacoes_membros").update({ aprovado: !x.aprovado }).eq("id", x.id).then(function(r){ if (r.error) return toast("Não foi possível agora."); loadMod(); }); }, x.aprovado ? "" : "btn-terra");
  var cartao = btnAct("Cartão + WhatsApp", function(){ abrirCartao(x); }, "btn-wa");
  var del = btnAct("Excluir", function(){ del.textContent = "Confirmar?"; del.onclick = function(){ sb.from("indicacoes_membros").delete().eq("id", x.id).then(loadMod); }; });
  ac.append(principal, cartao, del); el.appendChild(ac);
  return el;
}
function indRender(){
  var box = $("pModInds"); box.innerHTML = "";
  var lista = indDados.filter(function(x){ return indFiltro === "todas" || (indFiltro === "espera" ? !x.aprovado : x.aprovado); });
  lista.forEach(function(x){ box.appendChild(indCard(x)); });
  if (!lista.length) box.appendChild(h("p", "muted", indFiltro === "espera" ? "Nenhuma indicação aguardando. 🎉" : "Nada por aqui ainda."));
  var n = indDados.filter(function(x){ return !x.aprovado; }).length;
  $("indN").textContent = n ? String(n) : ""; $("indN").hidden = !n;
}
$$("#indFiltros .chip").forEach(function(c){ c.addEventListener("click", function(){ indFiltro = c.getAttribute("data-f"); $$("#indFiltros .chip").forEach(function(x){ x.setAttribute("aria-pressed", x === c); }); indRender(); }); });
function loadMod(){
  sb.from("indicacoes_membros").select("id,autor,nome,categoria,especialidade,onde,atendimento,plano,planos,como_conheceu,porque,contato,aprovado,criado_em").order("criado_em", { ascending: false }).limit(100).then(function(r){
    indDados = r.data || []; indRender();
  });
}
// --- VIPs (até 20): publicam em A Casa e colocam vídeo de até 1 minuto
function loadVips(){
  sb.from("vips").select("user_id,criado_em").order("criado_em", { ascending: true }).then(function(r){
    var ids = (r.data || []).map(function(x){ return x.user_id; }), box = $("vipLista"); box.innerHTML = "";
    $("vipCount").textContent = "VIPs · " + ids.length + " de 20";
    if (!ids.length) { box.appendChild(h("p", "muted", "Ninguém ainda. Busque uma pessoa acima.")); return; }
    sb.from("perfis").select("user_id,nome,apelido").in("user_id", ids).then(function(p){
      (p.data || []).forEach(function(x){
        var nome = x.apelido || x.nome || "Alguém", el = h("div", "mod-item"), body = h("div"), act = h("div", "confirm");
        body.append(h("small", null, "VIP"), h("p", null, nome));
        var rm = btnAct("Remover", function(){ rm.textContent = "Confirmar?"; rm.onclick = function(){ sb.rpc("vip_remover", { p_user: x.user_id }).then(loadVips); }; });
        act.appendChild(rm); el.append(avSpan(x.user_id, nome), body, act); box.appendChild(el);
      });
    });
  });
}
var vipT = null;
$("vipBusca").addEventListener("input", function(){
  clearTimeout(vipT); var q = this.value.trim(); var box = $("vipRes"); if (q.length < 2) { box.innerHTML = ""; return; }
  vipT = setTimeout(function(){
    sb.from("perfis").select("user_id,nome,apelido").or("nome.ilike.%" + q.replace(/[%,()]/g, "") + "%,apelido.ilike.%" + q.replace(/[%,()]/g, "") + "%").limit(8).then(function(r){
      box.innerHTML = ""; (r.data || []).forEach(function(x){
        var nome = x.apelido || x.nome || "Alguém", b = h("button", "side-person"); b.type = "button"; var tx = h("span"); tx.append(h("b", null, nome), h("small", null, "Convidar como VIP")); b.append(avSpan(x.user_id, nome), tx);
        b.addEventListener("click", function(){ sb.rpc("vip_adicionar", { p_user: x.user_id }).then(function(rr){ if (rr.error) return toast(String(rr.error.message || "").indexOf("limite_vips") > -1 ? "Já são 20 VIPs. Remova alguém antes." : "Não foi possível agora."); $("vipBusca").value = ""; box.innerHTML = ""; toast(nome + " agora é VIP."); loadVips(); }); });
        box.appendChild(b);
      });
      if (!box.childNodes.length) box.appendChild(h("p", "hint", "Ninguém com esse nome."));
    });
  }, 250);
});
// --- link único de anúncio
$("convGerar").addEventListener("click", function(){
  var btn = $("convGerar"); btn.disabled = true;
  sb.rpc("anuncio_convite_criar", { p_marca: $("convMarca").value.trim() }).then(function(r){
    btn.disabled = false;
    if (r.error || !r.data) return toast("Não foi possível gerar o link. Rode o SQL v23 no Supabase.");
    var url = SITE_URL + "#anuncio/" + r.data; $("convUrl").value = url; $("convSaida").hidden = false;
    $("convZap").href = waLink("Olá! Aqui está o seu link para cadastrar o anúncio na *Café, Graça & Fralda*. Ele funciona uma única vez; é só entrar, preencher e o anúncio já vai ao ar:\\n" + url, "");
  });
});
$("convCopiar").addEventListener("click", function(){ copyText($("convUrl").value, "Link copiado"); });
$("copyMails").addEventListener("click", function(){ copyText(panel.subs.map(function(s){ return s.email; }).join(", "), "E-mails copiados"); });
$("copyPhones").addEventListener("click", function(){ copyText(panel.subs.map(function(s){ return s.whatsapp; }).join("\n"), "WhatsApps copiados"); });


// --- Alertas de linguagem, anunciantes e ofertas
var ORIGEM_NOME = { posts: "Mesa", post_comentarios: "Comentário na Mesa", pubs: "A Casa", pub_comentarios: "Comentário na Casa", lazer: "Quintal" };
function btnAct(txt, fn, cls){ var b = h("button", "btn btn-ghost btn-sm" + (cls ? " " + cls : ""), txt); b.type = "button"; b.addEventListener("click", fn); return b; }
function loadAlertas(){
  sb.from("alertas").select("id,user_id,autor,origem,nivel,trecho,status,criado_em").order("criado_em", { ascending: false }).limit(60).then(function(r){
    var box = $("pAlertas"); box.innerHTML = ""; var abertos = 0;
    (r.data || []).forEach(function(a){
      if (a.status === "aberto") abertos++;
      var el = h("div", "mod-item" + (a.status === "aberto" ? "" : " off")), body = h("div");
      body.append(h("small", null, (a.nivel === 2 ? "🔴 Ofensa grave (escondida) · " : "🟡 Palavrão · ") + a.autor + " · " + (ORIGEM_NOME[a.origem] || a.origem) + " · " + ago(a.criado_em) + (a.status === "aberto" ? "" : " · resolvido")), h("p", null, a.trecho));
      var act = h("div", "confirm");
      if (a.status === "aberto") {
        var run = function(acao, msg){ return function(){ if (msg && !confirm(msg)) return; sb.rpc("alerta_resolver", { p_id: a.id, p_acao: acao }).then(function(x){ if (x.error) toast("Não foi possível agora."); loadAlertas(); }); }; };
        act.append(btnAct("Ignorar", run("ignorar")), btnAct("Advertir", run("advertir", "Enviar um aviso para esta pessoa?")), btnAct("Apagar", run("apagar", "Apagar este conteúdo?")), btnAct("Banir", run("banir", "Banir esta pessoa? Ela não poderá publicar, comentar nem mandar mensagens."), "danger"));
      }
      el.append(body, act); box.appendChild(el);
    });
    if (!box.childNodes.length) box.appendChild(h("p", "muted", "Nenhum alerta. Tudo tranquilo."));
    var n = $("alertaN"); n.textContent = abertos ? String(abertos) : ""; n.hidden = !abertos;
  });
}
function loadAnunc(){
  sb.from("anunciantes").select("user_id,marca,tipo,instagram,whatsapp,cidade,sobre,status,confiavel,criado_em").order("criado_em", { ascending: false }).limit(100).then(function(r){
    var box = $("pAnunc"); box.innerHTML = "";
    (r.data || []).forEach(function(a){
      var el = h("div", "mod-item" + (a.status === "ativo" ? "" : " off")), body = h("div");
      body.append(h("small", null, a.marca + " · " + a.tipo + " · " + a.status + (a.confiavel ? " · confiável" : "") + " · " + ago(a.criado_em)), h("p", null, [a.instagram, a.whatsapp ? "wa.me/" + a.whatsapp : "", a.cidade].filter(Boolean).join(" · ")), h("p", null, a.sobre || ""));
      var set = function(patch){ return function(){ sb.from("anunciantes").update(patch).eq("user_id", a.user_id).then(loadAnunc); }; };
      var act = h("div", "confirm");
      if (a.whatsapp) { var w = h("a", "btn btn-ghost btn-sm", "WhatsApp"); w.href = "https://wa.me/" + a.whatsapp; w.target = "_blank"; w.rel = "noopener"; act.appendChild(w); }
      if (a.status !== "ativo") act.appendChild(btnAct("Ativar", set({ status: "ativo" })));
      if (a.status === "ativo" && a.whatsapp) { var lk2 = h("a", "btn btn-wa btn-sm", "Enviar link do anúncio"); lk2.href = waLink("Olá, " + a.marca + "! O seu pedido para anunciar na *Café, Graça & Fralda* foi aprovado. 🎉\n\nPara cadastrar o seu anúncio (foto, link, descrição e o que quiser), entre por aqui e toque em *Quero anunciar*:\n" + SITE_URL + "#anunciar", a.whatsapp); lk2.target = "_blank"; lk2.rel = "noopener"; act.appendChild(lk2); }
      if (a.status === "ativo") { act.appendChild(btnAct(a.confiavel ? "Tirar confiável" : "Marcar confiável", set({ confiavel: !a.confiavel }))); act.appendChild(btnAct("Suspender", set({ status: "suspenso" }))); }
      if (a.status === "pendente") act.appendChild(btnAct("Recusar", set({ status: "recusado" })));
      el.append(body, act); box.appendChild(el);
    });
    if (!box.childNodes.length) box.appendChild(h("p", "muted", "Ninguém pediu para anunciar ainda."));
  });
}
function loadOfertasAdm(){
  sb.from("ofertas").select("id,marca,titulo,descricao,preco,cupom,link,categoria,validade,status,cliques,criado_em").order("status", { ascending: true }).order("criado_em", { ascending: false }).limit(100).then(function(r){
    var box = $("pOfertas"); box.innerHTML = "";
    (r.data || []).forEach(function(o){
      var el = h("div", "mod-item" + (o.status === "aprovada" ? "" : " off")), body = h("div");
      var lk = h("a", "link", o.link); lk.href = o.link; lk.target = "_blank"; lk.rel = "noopener noreferrer nofollow";
      body.append(h("small", null, o.marca + " · " + o.status + " · " + o.cliques + " cliques · até " + o.validade + " · " + o.categoria), h("p", null, o.titulo + (o.preco ? " · " + o.preco : "") + (o.cupom ? " · cupom " + o.cupom : "") + (o.descricao ? " — " + o.descricao : "")), lk);
      var set = function(s){ return function(){ sb.from("ofertas").update({ status: s }).eq("id", o.id).then(loadOfertasAdm); }; };
      var act = h("div", "confirm");
      if (o.status !== "aprovada") act.appendChild(btnAct("Aprovar", set("aprovada")));
      if (o.status !== "recusada") act.appendChild(btnAct("Recusar", set("recusada")));
      act.appendChild(btnAct("Excluir", function(){ if (confirm("Excluir esta oferta?")) sb.from("ofertas").delete().eq("id", o.id).then(loadOfertasAdm); }));
      el.append(body, act); box.appendChild(el);
    });
    if (!box.childNodes.length) box.appendChild(h("p", "muted", "Nenhuma oferta enviada ainda."));
  });
}

viewHooks.painel = function(sub){
  if (!auth.ready) return;
  var note = $("panelNote");
  if (!auth.user) { note.textContent = "Entre com o Google para acessar o painel."; $("panelApp").hidden = true; return; }
  if (!auth.admin) { note.textContent = auth.name() ? "Esta área é só para a administração." : "Verificando o seu acesso…"; $("panelApp").hidden = true; return; }
  note.textContent = "Inscritos nos devocionais, membros com WhatsApp e indicações enviadas. As publicações você modera direto na Casa e na Mesa.";
  $("panelApp").hidden = false;
  if (sub === "moderacao") loadMod(); else if (sub === "membros") loadMembros(); else if (sub === "alertas") loadAlertas(); else if (sub === "anunciantes") loadAnunc(); else if (sub === "ofertas") loadOfertasAdm(); else if (sub === "vips") loadVips(); else if (sub === "parceiros") loadParceiros(); else if (sub === "emails") loadEmails(); else if (sub === "contatos") loadContatos(); else loadSubs();
  if (sub !== "moderacao") sb.from("indicacoes_membros").select("id", { count: "exact", head: true }).eq("aprovado", false).then(function(c){ var n = $("indN"); n.textContent = c.count ? String(c.count) : ""; n.hidden = !c.count; });
  if (sub !== "alertas") sb.from("alertas").select("id", { count: "exact", head: true }).eq("status", "aberto").then(function(c){ var n = $("alertaN"); n.textContent = c.count ? String(c.count) : ""; n.hidden = !c.count; });
};
auth.on(function(){ if (route.view === "painel") viewHooks.painel(route.sub); });

// --- Parceiros da Casa: cadastro por e-mail (pastores, igrejas e profissionais com Colunas)
function parcLimpa(){ ["parc-id", "parc-email", "parc-nome", "parc-titulo", "parc-igreja", "parc-foco", "parc-bio", "parc-ig", "parc-zap"].forEach(function(i){ $(i).value = ""; }); $("parc-tipo").value = "pastor"; $("parc-email").readOnly = false; setStatus($("parcStatus"), ""); }
function loadParceiros(){
  if (!sb) return;
  sb.rpc("parceiros_admin_lista").then(function(r){
    var box = $("parcLista"); box.innerHTML = "";
    if (r.error) { box.appendChild(h("p", "muted", "Falta rodar a atualização v27 no banco.")); return; }
    var lista = r.data || []; $("parcCount").textContent = "Parceiros da Casa · " + lista.length;
    if (!lista.length) { box.appendChild(h("p", "muted", "Nenhum parceiro ainda. Cadastre pelo formulário acima.")); return; }
    lista.forEach(function(x){
      var el = h("div", "mod-item" + (x.ativo ? "" : " off")), body = h("div"), act = h("div", "confirm");
      body.append(h("small", null, (PARC_TIPO[x.tipo] || "Parceiro") + (x.ativo ? "" : " · desativado") + (x.user_id ? " · já entrou" : " · aguardando o primeiro acesso")), h("p", null, x.nome + (parcLinha(x) ? " · " + parcLinha(x) : "")), h("small", null, x.email));
      var ed = btnAct("Editar", function(){
        $("parc-id").value = x.id; $("parc-email").value = x.email; $("parc-tipo").value = x.tipo; $("parc-nome").value = x.nome; $("parc-titulo").value = x.titulo || ""; $("parc-igreja").value = x.igreja || ""; $("parc-foco").value = x.foco || "";
        $("parc-bio").value = x.bio || ""; $("parc-ig").value = x.instagram || ""; $("parc-zap").value = x.whatsapp ? x.whatsapp.replace(/^55/, "") : ""; setStatus($("parcStatus"), ""); $("parcForm").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      var tg = btnAct(x.ativo ? "Desativar" : "Reativar", function(){ tg.textContent = "Confirmar?"; tg.onclick = function(){ sb.rpc("parceiro_ativar", { p_id: x.id, p_ativo: !x.ativo }).then(loadParceiros); }; });
      act.append(ed, tg); el.append(avSpan(x.user_id, x.nome), body, act); box.appendChild(el);
    });
  });
}
$("parc-zap").addEventListener("input", maskPhone);
$("parcLimpar").addEventListener("click", parcLimpa);
$("parcForm").addEventListener("submit", function(e){
  e.preventDefault(); var st = $("parcStatus"), email = val("parc-email").toLowerCase(), nome = val("parc-nome"), zapRaw = $("parc-zap").value.trim(), zap = zapRaw ? normZap(zapRaw) : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setStatus(st, "Digite o e-mail de entrada.", "err");
  if (nome.length < 2) return setStatus(st, "Digite o nome.", "err");
  if (zapRaw && !zap) return setStatus(st, "WhatsApp com DDD, ou deixe em branco.", "err");
  $("parcSalvar").disabled = true; setStatus(st, "Salvando…");
  sb.rpc("parceiro_salvar", { p_id: val("parc-id") || null, p_email: email, p_tipo: $("parc-tipo").value, p_nome: nome, p_titulo: val("parc-titulo"), p_igreja: val("parc-igreja"), p_foco: val("parc-foco"), p_bio: $("parc-bio").value.trim(), p_instagram: val("parc-ig"), p_whatsapp: zap || "" }).then(function(r){
    $("parcSalvar").disabled = false;
    if (r.error) return setStatus(st, "Não foi possível salvar. Confira os dados" + (String(r.error.message || "").indexOf("nao_autorizado") > -1 ? " (só a administração)." : "."), "err");
    setStatus(st, "Parceiro salvo. Quando entrar com esse e-mail, o acesso já está liberado.", "ok"); parcLimpa(); loadParceiros();
  });
});

// --- E-mails semanais: programação (editar antes do envio, pausar, teste)
var EM_ROTULO = { programado: "Programado", enviando: "Enviando…", enviado: "Enviado", perdido: "Perdido (passou do horário)", falhou: "Falhou", pausado: "Pausado" };
function emDataBr(iso){ try { return new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }); } catch(e){ return iso; } }
// data do banco -> campo "datetime-local" no horário de Brasília (e de volta)
function emParaCampo(iso){ try { return new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).replace(" ", "T").slice(0, 16); } catch(e){ return ""; } }
function emDoCampo(v){ return new Date(v + ":00-03:00").toISOString(); }
function emLimpaForm(){ ["em-id", "em-assunto", "em-titulo", "em-texto", "em-versiculo", "em-ref", "em-botao", "em-link"].forEach(function(i){ $(i).value = ""; }); $("em-botao").value = "Ler na comunidade"; $("em-link").value = "https://cafegracaefralda.com.br/#inicio"; $("em-publicar").checked = true; var d = new Date(Date.now() + 7 * 864e5); $("em-quando").value = emParaCampo(d.toISOString()).slice(0, 11) + "20:30"; }
function loadEmails(){
  if (!sb) return;
  sb.from("email_envios").select("id,quando,assunto,titulo,texto,versiculo,referencia,botao,link,status,total,erros,publicar,pub_id").order("quando", { ascending: true }).then(function(r){
    var box = $("emLista"); box.innerHTML = "";
    if (r.error) { box.appendChild(h("p", "muted", "Falta rodar a atualização v29 no banco.")); return; }
    var lista = r.data || []; $("emCount").textContent = "E-mails semanais · " + lista.filter(function(x){ return x.status === "programado"; }).length + " programados";
    lista.forEach(function(x){
      var el = h("div", "mod-item" + (x.status === "pausado" || x.status === "perdido" ? " off" : "")), body = h("div"), act = h("div", "confirm");
      body.append(h("small", null, emDataBr(x.quando) + " · " + (EM_ROTULO[x.status] || x.status) + (x.publicar ? " · post em A Casa" + (x.pub_id ? " ✓" : "") : "") + (x.total != null ? " · " + x.total + " enviados" + (x.erros ? ", " + x.erros + " com erro" : "") : "")), h("p", null, x.assunto));
      if (x.status === "programado" || x.status === "pausado") {
        var ed = btnAct("Editar", function(){
          $("em-id").value = x.id; $("em-quando").value = emParaCampo(x.quando); $("em-publicar").checked = !!x.publicar; $("em-assunto").value = x.assunto; $("em-titulo").value = x.titulo; $("em-texto").value = x.texto; $("em-versiculo").value = x.versiculo || ""; $("em-ref").value = x.referencia || ""; $("em-botao").value = x.botao; $("em-link").value = x.link;
          $("emForm").hidden = false; $("emForm").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        var del = btnAct("Apagar", function(){ del.textContent = "Confirmar?"; del.onclick = function(){ sb.from("email_envios").delete().eq("id", x.id).then(loadEmails); }; });
        var pz = btnAct(x.status === "pausado" ? "Retomar" : "Pausar", function(){ sb.from("email_envios").update({ status: x.status === "pausado" ? "programado" : "pausado" }).eq("id", x.id).then(loadEmails); });
        act.append(ed, pz, del);
      }
      el.append(body, act); box.appendChild(el);
    });
  });
}
$("emCancelar").addEventListener("click", function(){ $("emForm").hidden = true; });
$("emNovo").addEventListener("click", function(){ emLimpaForm(); setStatus($("emStatus"), ""); $("emForm").hidden = false; $("emForm").scrollIntoView({ behavior: "smooth", block: "start" }); });
$("emForm").addEventListener("submit", function(e){
  e.preventDefault(); var st = $("emStatus"), link = val("em-link");
  if (!/^https:\/\/[^\s]+$/.test(link)) return setStatus(st, "O link do botão precisa começar com https://", "err");
  if (val("em-assunto").length < 3 || val("em-titulo").length < 3 || val("em-texto").length < 3) return setStatus(st, "Preencha assunto, título e texto.", "err");
  if (!val("em-quando")) return setStatus(st, "Escolha o dia e a hora do envio.", "err");
  var row = { quando: emDoCampo(val("em-quando")), assunto: val("em-assunto"), titulo: val("em-titulo"), texto: $("em-texto").value.trim(), versiculo: val("em-versiculo") || null, referencia: val("em-ref") || null, botao: val("em-botao") || "Ler na comunidade", link: link, publicar: $("em-publicar").checked };
  $("emSalvar").disabled = true;
  var q = val("em-id") ? sb.from("email_envios").update(row).eq("id", val("em-id")) : sb.from("email_envios").insert(row);
  q.then(function(r){
    $("emSalvar").disabled = false; if (r.error) return setStatus(st, "Não foi possível salvar. Confira os dados (título até 120 e texto até 1800 letras).", "err");
    setStatus(st, "Salvo.", "ok"); $("emForm").hidden = true; loadEmails();
  });
});
$("emTeste").addEventListener("click", function(){
  var st = $("emStatus"); setStatus(st, "Enviando o teste…"); $("emTeste").disabled = true;
  function falha(txt){ $("emTeste").disabled = false; setStatus(st, "Não foi possível enviar o teste. Motivo: " + txt, "err"); }
  sb.functions.invoke("enviar-semanal", { body: { teste: true } }).then(function(r){
    if (!r.error && r.data && r.data.ok) { $("emTeste").disabled = false; return setStatus(st, "Teste enviado para " + r.data.para + ". Veja a caixa de entrada e o spam.", "ok"); }
    var ctx = r.error && r.error.context;
    if (ctx && typeof ctx.json === "function") return ctx.json().then(function(j){ falha(String((j && (j.detalhe || j.erro)) || "a função respondeu com erro")); }, function(){ falha("a função respondeu com erro (" + (ctx.status || "?") + ")"); });
    falha(r.error ? "a função não respondeu. Ela foi publicada com o nome enviar-semanal?" : String((r.data && (r.data.detalhe || r.data.erro)) || "resposta inesperada"));
  });
});

// --- Contatos: lista de quem deixou o WhatsApp (e aceitou o contato) para a equipe mandar a mensagem da semana por WhatsApp ou SMS
var ctt = { lista: [] };
function cttPrimeiroNome(n){ return String(n || "").trim().split(/\s+/)[0] || "tudo bem"; }
function cttMsg(m){ return $("ctt-msg").value.replace(/\{nome\}/gi, cttPrimeiroNome(m.nome)); }
function cttMarcas(){ try { return JSON.parse(localStorage.getItem("cgf-ctt-marcas") || "{}"); } catch(e){ return {}; } }
function cttMarcaSalva(o){ try { localStorage.setItem("cgf-ctt-marcas", JSON.stringify(o)); } catch(e){} }
function cttFone(m){ var d = String(m.whatsapp || "").replace(/\D/g, ""); return d; }
function cttFormata(d){ var n = d.replace(/^55/, ""); return n.length >= 10 ? "(" + n.slice(0, 2) + ") " + n.slice(2, n.length - 4) + "-" + n.slice(-4) : d; }
function cttRender(){
  var box = $("cttLista"); box.innerHTML = ""; var marcas = cttMarcas();
  ctt.lista.forEach(function(m){
    var fone = cttFone(m), el = h("div", "mod-item"), body = h("div"), act = h("div", "confirm");
    body.append(h("small", null, cttFormata(fone)), h("p", null, m.nome), marcas[fone] ? h("small", null, "✓ enviado " + new Date(marcas[fone]).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })) : h("small", null, ""));
    var wa = h("a", "btn btn-wa btn-sm", "WhatsApp"); wa.href = "https://wa.me/" + fone + "?text=" + encodeURIComponent(cttMsg(m)); wa.target = "_blank"; wa.rel = "noopener noreferrer";
    var sms = h("a", "btn btn-ghost btn-sm", "SMS"); sms.href = "sms:+" + fone + "?&body=" + encodeURIComponent(cttMsg(m));
    var ok = h("button", "btn btn-ghost btn-sm", marcas[fone] ? "Desmarcar" : "✓ Enviado"); ok.type = "button";
    ok.addEventListener("click", function(){ var o = cttMarcas(); if (o[fone]) delete o[fone]; else o[fone] = new Date().toISOString(); cttMarcaSalva(o); cttRender(); });
    act.append(wa, sms, ok); el.append(avSpan(null, m.nome), body, act); box.appendChild(el);
  });
}
function loadContatos(){
  sb.rpc("membros_contatos").then(function(r){
    var todos = r.data || []; ctt.lista = todos.filter(function(m){ return m.whatsapp; });
    $("cttCount").textContent = ctt.lista.length + (ctt.lista.length === 1 ? " contato" : " contatos") + " de " + todos.length + " membros";
    if (!ctt.lista.length) { $("cttLista").innerHTML = ""; $("cttLista").appendChild(h("p", "muted", "Ninguém deixou o WhatsApp ainda.")); }
    if (!$("ctt-msg").value) {
      var padrao = "Oi, {nome}! ☕ Aqui é da comunidade Café, Graça & Fralda.\n\nO livro está na mesa para você ler, sem pressa:\nhttps://cafegracaefralda.com.br/#inicio\n\nPara não receber mais, responda SAIR.";
      $("ctt-msg").value = padrao;
      sb.from("email_envios").select("titulo,texto,botao,link").eq("status", "programado").order("quando", { ascending: true }).limit(1).then(function(e){
        var x = e && !e.error && e.data && e.data[0]; if (!x || $("ctt-msg").value !== padrao) return;
        $("ctt-msg").value = "Oi, {nome}! ☕ " + x.titulo + "\n\n" + String(x.texto).split(/\n{2,}/)[0] + "\n\n" + x.botao + ": " + x.link + "\n\nPara não receber mais, responda SAIR."; cttRender();
      });
    }
    cttRender();
  });
}
$("ctt-msg").addEventListener("input", cttRender);
$("cttZerar").addEventListener("click", function(){ cttMarcaSalva({}); cttRender(); });
$("cttCopiar").addEventListener("click", function(){ copyText(ctt.lista.map(function(m){ return "+" + cttFone(m); }).join("\n"), "Números copiados"); });
$("cttCsv").addEventListener("click", function(){
  var linhas = ["nome;whatsapp;email;desde"].concat(ctt.lista.map(function(m){ return [m.nome, "+" + cttFone(m), m.email || "", new Date(m.desde).toISOString().slice(0, 10)].map(function(x){ return '"' + String(x).replace(/"/g, '""') + '"'; }).join(";"); }));
  var blob = new Blob(["\ufeff" + linhas.join("\n")], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "contatos-cafe-graca-fralda.csv"; document.body.appendChild(a); a.click(); a.remove();
});
