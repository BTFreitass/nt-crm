import "server-only";
import { ErroNegocio } from "@/lib/result";

export type DadosEmail = {
  para: string;
  assunto: string;
  html: string;
  texto?: string;
};

/**
 * Envio de e-mail transacional via Resend (https://resend.com).
 * Em produção, nunca grava links/tokens sensíveis em console.info quando RESEND_API_KEY falta (SEG-20).
 */
export async function enviarEmail(dados: DadosEmail): Promise<{ ok: boolean; provedor: "RESEND" | "CONSOLE"; id?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "NT CRM <no-reply@ntcrm.com.br>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.error(`[e-mail] RESEND_API_KEY não configurada em produção (assunto: ${dados.assunto}).`);
      throw new ErroNegocio("Serviço de envio de e-mail indisponível no momento. Contate o suporte.");
    }
    console.info(`[e-mail/dev] Para: ${dados.para} · Assunto: ${dados.assunto}`);
    return { ok: true, provedor: "CONSOLE" };
  }

  try {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [dados.para],
        subject: dados.assunto,
        html: dados.html,
        text: dados.texto,
      }),
    });
    if (!resp.ok) {
      console.error("[e-mail/resend] erro HTTP:", resp.status);
      return { ok: false, provedor: "RESEND" };
    }
    const json = (await resp.json()) as { id?: string };
    return { ok: true, provedor: "RESEND", id: json.id };
  } catch (e) {
    console.error("[e-mail/resend] falha de rede:", e);
    return { ok: false, provedor: "RESEND" };
  }
}
