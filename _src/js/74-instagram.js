// Compartilhar a postagem: link direto da postagem + resumo. No celular abre o menu de compartilhar do aparelho; no computador copia.
// Instagram: o botão abre uma escolha (link, Stories com imagem, copiar). O Instagram não deixa a página colocar o link no Story sozinha,
// então copiamos o link e a pessoa cola no adesivo "Link" do Story (o texto na tela explica).
function igTexto(o){
  var resumo = String(o.title || o.body || "").replace(/\s+/g, " ").trim(), corte = resumo.length > 120;
  resumo = resumo.slice(0, 120).trim();
  var abre = o.acao === "ler" ? "Acabei de ler no Café, Graça & Fralda" : "Acabei de postar no Café, Graça & Fralda";
  return abre + (resumo ? ": “" + resumo + (corte ? "…" : "") + "”" : ".") + "\nVem conferir:";
}
function igCompartilhar(o){
  var texto = igTexto(o), url = o.url || SITE_URL;
  if (navigator.share) { navigator.share({ title: "Café, Graça & Fralda", text: texto, url: url }).catch(function(){}); return; }
  copyText(texto + " " + url, "Texto e link copiados. Cole no Instagram.");
}
// Imagem 1080x1920 para os Stories: cartão com o texto (e a foto, quando dá para usar)
function igCartao(o, comFoto, mime){
  return new Promise(function(done){
    var W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H; var g = c.getContext("2d");
    function rr(x, y, w, hh, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function quebra(t, max, fonte){ g.font = fonte; var ls = [], l = ""; String(t).split(/\s+/).forEach(function(w){ var tt = l ? l + " " + w : w; if (g.measureText(tt).width > max && l) { ls.push(l); l = w; } else l = tt; }); if (l) ls.push(l); return ls; }
    function pinta(img){
      var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#F7E3D3"); gr.addColorStop(1, "#EFD9C6"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.textAlign = "center"; g.fillStyle = "#B65B3A"; g.font = "600 44px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText("☕  CAFÉ, GRAÇA & FRALDA", W / 2, 210);
      var cx = 90, cw = W - 180, imgH = img ? 520 : 0, lh = img ? 74 : 84;
      var corpo = String(o.title || o.body || "").replace(/\s+/g, " ").trim().slice(0, img ? 150 : 280), fonte = "italic 500 " + (img ? 58 : 66) + "px 'Cormorant Garamond', Georgia, serif";
      var linhas = quebra("“" + corpo + (corpo.length >= (img ? 150 : 280) ? "…" : "") + "”", cw - 120, fonte).slice(0, img ? 5 : 11);
      var ch = Math.max(560, Math.min(1180, 70 + (img ? imgH + 50 : 0) + linhas.length * lh + 190)), cy = Math.round(300 + (1180 - ch) / 2);
      g.save(); g.shadowColor = "rgba(60,40,25,.18)"; g.shadowBlur = 50; g.shadowOffsetY = 20; g.fillStyle = "#FFFFFF"; rr(cx, cy, cw, ch, 56); g.fill(); g.restore();
      var y = cy + 70;
      if (img) { var ih = imgH, iw = cw - 80, k = Math.max(iw / img.width, ih / img.height), sw = iw / k, sh = ih / k; g.save(); rr(cx + 40, y, iw, ih, 36); g.clip(); g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, cx + 40, y, iw, ih); g.restore(); y += ih + 50; }
      g.textAlign = "left"; g.fillStyle = "#2B1F18"; g.font = fonte;
      linhas.forEach(function(l, i){ g.fillText(l, cx + 60, y + 60 + i * lh); });
      if (o.nome) { g.fillStyle = "#B65B3A"; g.font = "700 42px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText("— " + String(o.nome).split(" ")[0], cx + 60, cy + ch - 60); }
      g.textAlign = "center"; g.fillStyle = "#2B1F18"; rr(W / 2 - 300, 1560, 600, 110, 55); g.fill(); g.fillStyle = "#fff"; g.font = "700 40px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText("Toque no link e entre na mesa", W / 2, 1627);
      g.fillStyle = "#7A6656"; g.font = "500 34px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText("cafegracaefralda.com.br", W / 2, 1730);
      c.toBlob(function(b){ done(b); }, mime || "image/png", .92);
    }
    if (comFoto && o.img) { var im = new Image(); im.crossOrigin = "anonymous"; im.onload = function(){ try { pinta(im); } catch(e){ igCartao(o, false, mime).then(done); } }; im.onerror = function(){ igCartao(o, false, mime).then(done); }; im.src = o.img; }
    else pinta(null);
  });
}
function igStory(o){
  var url = o.url || SITE_URL;
  try { navigator.clipboard.writeText(url); } catch(e){}
  toast("Preparando o seu Story…");
  igCartao(o, true).then(function(blob){
    if (!blob) return copyText(url, "Não foi possível criar a imagem. Link copiado.");
    var f = new File([blob], "cafe-graca-fralda-story.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f] }).then(function(){ toast("Link copiado. No Story, toque no adesivo Link e cole."); }).catch(function(){ toast("Link copiado. Para o Story, escolha Instagram no menu."); });
    } else {
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      toast("Imagem salva e link copiado. Poste no Story e cole no adesivo Link.");
    }
  });
}
// Story aqui no site: o cartão da postagem vira o fundo e o link entra como botão clicável
function igStorySite(o){
  toast("Preparando o story…");
  igCartao(o, true, "image/jpeg").then(function(blob){
    if (!blob) return toast("Não foi possível criar o story agora.");
    sedAbrir({ blob: blob, url: URL.createObjectURL(blob), kind: "image" });
    sed.els.push({ t: "link", u: o.url || SITE_URL, l: "Ver postagem", x: 50, y: 88 }); sedRender(); $("sedDica").hidden = true;
  });
}
function igMenu(o){
  var d = document.getElementById("igSheet");
  if (!d) {
    d = document.createElement("dialog"); d.id = "igSheet"; d.className = "sheet-dlg ig-sheet"; d.setAttribute("aria-label", "Compartilhar no Instagram");
    d.addEventListener("click", function(e){ if (e.target === d) d.close(); }); document.body.appendChild(d);
  }
  d.innerHTML = ""; var box = h("div", "sheet-box ig-box");
  box.appendChild(h("h3", null, "Compartilhar a postagem"));
  function op(tit, sub, fn){ var b = h("button", "ig-op"); b.type = "button"; b.append(h("b", null, tit), h("small", null, sub)); b.addEventListener("click", function(){ d.close(); fn(); }); box.appendChild(b); }
  op("No story do Café, Graça & Fralda", "Cria o story aqui no site, com o link clicável", function(){ igStorySite(o); });
  op("Nos Stories do Instagram", "O Instagram só aceita link no adesivo Link: a imagem sai pronta e o link fica copiado para você colar", function(){ igStory(o); });
  op("Mandar o link da postagem", "Abre o menu do celular (Instagram, WhatsApp, mensagens…)", function(){ igCompartilhar(o); });
  if (o.wa) op("Enviar no WhatsApp", "Abre uma conversa com a postagem e o link", function(){ window.open(o.wa, "_blank", "noopener"); });
  op("Copiar o link", (o.url || SITE_URL).replace(/^https?:\/\//, ""), function(){ copyText(o.url || SITE_URL, "Link da postagem copiado."); });
  var x = h("button", "btn btn-ghost", "Agora não"); x.type = "button"; x.addEventListener("click", function(){ d.close(); }); box.appendChild(x);
  d.appendChild(box); d.showModal();
}
function igBtn(o, cls, ic, label){
  var b = h("button", cls || null); b.type = "button"; var lb = h("span", "lb"); lb.textContent = label || "Instagram"; b.append(icon(ic || "i-ig"), lb); b.title = label ? "Compartilhar" : "Compartilhar no Instagram";
  b.setAttribute("aria-label", label || "Compartilhar no Instagram"); b.addEventListener("click", function(){ igMenu(typeof o === "function" ? o() : o); }); return b;
}
