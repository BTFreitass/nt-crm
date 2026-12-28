import { randomBytes } from "node:crypto";
import { validarUrlWebhookExterno } from "@/lib/seguranca";

export const PROVEDORES_WHATSAPP = [
  { id: "SIMULACAO", nome: "Modo simulação (sem custo)" },
  { id: "META_CLOUD", nome: "WhatsApp Business Cloud API (Meta)" },
  { id: "EVOLUTION", nome: "Evolution API / Parceiro" },
] as const;

export const PROVEDORES_ASSINATURA = [
  { id: "SIMULACAO", nome: "Modo simulação (sem custo)" },
  { id: "ZAPSIGN", nome: "ZapSign" },
  { id: "CLICKSIGN", nome: "Clicksign" },
  { id: "D4SIGN", nome: "D4Sign" },
] as const;

export type ConfigIntegracaoMapa = Record<string, string | undefined>;

export async function despacharWhatsApp(params: {
  provedor: string;
  modoSimulacao: boolean;
  config: ConfigIntegracaoMapa;
  telefone: string;
  texto: string;
}): Promise<{ ok: boolean; status: "SIMULADO" | "SUCESSO" | "ERRO"; protocolo?: string; detalhes: string }> {
  const fone = params.telefone.replace(/\D/g, "");
  const foneE164 = fone.startsWith("55") ? fone : `55${fone}`;

  if (params.modoSimulacao || params.provedor === "SIMULACAO") {
    const protocolo = `sim-wa-${randomBytes(4).toString("hex")}`;
    return {
      ok: true,
      status: "SIMULADO",
      protocolo,
      detalhes: `[Simulação] Mensagem preparada para +${foneE164} (${protocolo}).`,
    };
  }

  if (params.provedor === "META_CLOUD") {
    const { apiToken, phoneNumberId } = params.config;
    if (!apiToken || !phoneNumberId) {
      return { ok: false, status: "ERRO", detalhes: "Informe apiToken e phoneNumberId da Meta Cloud API." };
    }
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: foneE164,
        type: "text",
        text: { body: params.texto },
      }),
    });
    if (!resp.ok) {
      return { ok: false, status: "ERRO", detalhes: `Meta API retornou HTTP ${resp.status}.` };
    }
    const json = (await resp.json()) as { messages?: { id?: string }[] };
    return { ok: true, status: "SUCESSO", protocolo: json.messages?.[0]?.id, detalhes: "Enviado via Meta Cloud API." };
  }

  if (params.provedor === "EVOLUTION") {
    const { baseUrl, apiToken, instancia } = params.config;
    if (!baseUrl || !apiToken || !instancia) {
      return { ok: false, status: "ERRO", detalhes: "Informe baseUrl, apiToken e instancia da Evolution API." };
    }
    const urlCheck = validarUrlWebhookExterno(baseUrl);
    if (!urlCheck.ok) {
      return { ok: false, status: "ERRO", detalhes: urlCheck.erro };
    }
    const resp = await fetch(`${urlCheck.url.toString().replace(/\/$/, "")}/message/sendText/${encodeURIComponent(instancia)}`, {
      method: "POST",
      headers: { apikey: apiToken, "Content-Type": "application/json" },
      body: JSON.stringify({ number: foneE164, text: params.texto }),
    });
    if (!resp.ok) {
      return { ok: false, status: "ERRO", detalhes: `Evolution API retornou HTTP ${resp.status}.` };
    }
    return { ok: true, status: "SUCESSO", detalhes: "Enviado via Evolution API." };
  }

  return { ok: false, status: "ERRO", detalhes: `Provedor WhatsApp desconhecido: ${params.provedor}` };
}

export async function despacharAssinaturaEletronica(params: {
  provedor: string;
  modoSimulacao: boolean;
  config: ConfigIntegracaoMapa;
  contratoId: string;
  titulo: string;
  signatarioNome: string;
  signatarioEmail: string | null;
}): Promise<{
  ok: boolean;
  status: "SIMULADO" | "SUCESSO" | "ERRO";
  externaId?: string;
  urlAssinatura?: string;
  detalhes: string;
}> {
  if (params.modoSimulacao || params.provedor === "SIMULACAO") {
    const externaId = `sim-sig-${randomBytes(4).toString("hex")}`;
    return {
      ok: true,
      status: "SIMULADO",
      externaId,
      urlAssinatura: `https://assinatura.simulada.ntcrm/${externaId}`,
      detalhes: `[Simulação] Envelope criado para ${params.signatarioNome} (${externaId}).`,
    };
  }

  if (!params.config.apiToken) {
    return { ok: false, status: "ERRO", detalhes: `Configure o apiToken do provedor ${params.provedor} antes de enviar em produção.` };
  }

  // Ponto de extensão pronto para conectar o endpoint específico do provedor escolhido
  return {
    ok: false,
    status: "ERRO",
    detalhes: `Conexão real com ${params.provedor} aguarda credenciais de produção; ative o modo simulação para testar o fluxo.`,
  };
}
