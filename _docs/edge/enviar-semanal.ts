// Café, Graça & Fralda · função de envio dos e-mails semanais (Supabase Edge Function "enviar-semanal").
// Chamada de 15 em 15 minutos pelo agendador do banco (v30). Só envia o que estiver programado para agora (até 12 h de atraso).
// Segredos (cadastrados no Supabase, nunca no código): RESEND_API_KEY. Opcional: EMAIL_DE (remetente).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL") ?? "";
const CHAVE_SERVICO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CHAVE_ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const DE = Deno.env.get("EMAIL_DE") ?? "Café, Graça & Fralda <ola@cafegracaefralda.com.br>";
const SITE = "https://cafegracaefralda.com.br/";

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const paragrafos = (t: string) => String(t ?? "").split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px;font-size:17px;line-height:1.6;color:#2B1F18">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

// Monta o e-mail (HTML e texto simples) de um envio para uma pessoa.
export function montar(envio: any, dest: { nome?: string; token: string }) {
  const nome = String(dest.nome ?? "").split(" ")[0];
  const sair = `${SITE}#emails/${dest.token}`;
  const oi = nome ? `Oi, ${esc(nome)}!` : "Oi!";
  const versiculo = envio.versiculo
    ? `<div style="margin:22px 0;padding:14px 18px;border-left:4px solid #B65B3A;background:#F6EEE3;border-radius:0 12px 12px 0"><p style="margin:0;font-family:Georgia,serif;font-style:italic;font-size:19px;line-height:1.5;color:#3a2c22">“${esc(envio.versiculo)}”</p><p style="margin:8px 0 0;font-size:14px;color:#7A6656">${esc(envio.referencia ?? "")}</p></div>`
    : "";
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F6EEE3;font-family:Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(envio.titulo)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#1D1A17;padding:18px 24px;color:#F6EEE3;font-family:Georgia,serif;font-size:20px">☕ Café, Graça &amp; Fralda</td></tr>
<tr><td style="padding:28px 24px 8px">
<p style="margin:0 0 6px;font-size:15px;color:#7A6656">${oi}</p>
<h1 style="margin:0 0 18px;font-family:Georgia,serif;font-weight:600;font-size:30px;line-height:1.15;color:#2B1F18">${esc(envio.titulo)}</h1>
${paragrafos(envio.texto)}${versiculo}
<p style="margin:26px 0"><a href="${esc(envio.link)}" style="display:inline-block;background:#B65B3A;color:#ffffff;text-decoration:none;font-weight:700;font-size:17px;padding:15px 26px;border-radius:999px">${esc(envio.botao)}</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#7A6656">Se o botão não abrir, copie este endereço: ${esc(envio.link)}</p>
</td></tr>
<tr><td style="padding:18px 24px 26px;border-top:1px solid #EFE3D3;font-size:12.5px;line-height:1.5;color:#7A6656">Você recebe este e-mail porque entrou na comunidade Café, Graça &amp; Fralda.<br>Não quer mais receber? <a href="${esc(sair)}" style="color:#B65B3A">Toque aqui para sair da lista</a>.</td></tr>
</table></td></tr></table></body></html>`;
  const texto = `${nome ? `Oi, ${nome}!` : "Oi!"}\n\n${envio.titulo}\n\n${envio.texto}\n\n${envio.versiculo ? `“${envio.versiculo}” ${envio.referencia ?? ""}\n\n` : ""}${envio.botao}: ${envio.link}\n\n---\nVocê recebe este e-mail porque entrou na comunidade Café, Graça & Fralda.\nPara sair da lista: ${sair}`;
  return { html, texto, sair };
}

async function enviarLote(envio: any, lote: any[]) {
  const corpo = lote.map((d) => {
    const m = montar(envio, d);
    return { from: DE, to: [d.email], subject: envio.assunto, html: m.html, text: m.texto, headers: { "List-Unsubscribe": `<${m.sair}>` } };
  });
  const r = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return { ok: r.ok, status: r.status, texto: r.ok ? "" : (await r.text()).slice(0, 300) };
}
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (!RESEND) return json({ erro: "RESEND_API_KEY não cadastrada" }, 500);
  const corpo = await req.json().catch(() => ({}));
  const admin = createClient(URL_SB, CHAVE_SERVICO);

  // Teste: só a administração, e só para o próprio e-mail dela
  if (corpo && corpo.teste) {
    const usuario = createClient(URL_SB, CHAVE_ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: ehAdmin } = await usuario.rpc("eh_admin");
    const { data: u } = await usuario.auth.getUser();
    if (!ehAdmin || !u?.user?.email) return json({ erro: "só a administração" }, 403);
    const { data: prox } = await admin.from("email_envios").select("*").in("status", ["programado", "pausado"]).order("quando").limit(1);
    const envio = prox && prox[0];
    if (!envio) return json({ erro: "nenhum envio programado" }, 404);
    const r = await enviarLote({ ...envio, assunto: "[TESTE] " + envio.assunto }, [{ email: u.user.email, nome: "teste", token: "00000000-0000-0000-0000-000000000000" }]);
    return json({ ok: r.ok, para: u.user.email, detalhe: r.texto }, r.ok ? 200 : 502);
  }

  // Envio da semana: pega o que está na hora (e só uma vez)
  const { data: pegos, error: e1 } = await admin.rpc("emails_reivindicar");
  if (e1) return json({ erro: e1.message }, 500);
  const envio = pegos && pegos[0];
  if (!envio) return json({ ok: true, nada: true });
  const { data: dest, error: e2 } = await admin.rpc("emails_destinatarios");
  if (e2 || !dest) { await admin.rpc("emails_concluir", { p_id: envio.id, p_total: 0, p_erros: 0, p_status: "falhou" }); return json({ erro: e2?.message ?? "sem destinatários" }, 500); }
  let enviados = 0, erros = 0;
  for (let i = 0; i < dest.length; i += 100) {
    const lote = dest.slice(i, i + 100), r = await enviarLote(envio, lote);
    if (r.ok) enviados += lote.length; else { erros += lote.length; console.error("lote falhou", r.status, r.texto); }
  }
  await admin.rpc("emails_concluir", { p_id: envio.id, p_total: enviados, p_erros: erros, p_status: enviados > 0 ? "enviado" : "falhou" });
  return json({ ok: true, envio: envio.id, enviados, erros });
});
