export type LeadWebhookNormalizado = {
  nome: string;
  telefone: string;
  email: string | null;
  cpf: string | null;
  midia: string | null;
  mensagem: string | null;
};

function texto(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 ? t : null;
}

/**
 * Normaliza payloads recebidos de sites, portais imobiliários, formulários ou Meta Lead Ads.
 */
export function extrairLeadDoPayload(bruto: unknown): { ok: true; data: LeadWebhookNormalizado } | { ok: false; erro: string } {
  if (!bruto || typeof bruto !== "object") {
    return { ok: false, erro: "Payload JSON inválido." };
  }

  const obj = { ...(bruto as Record<string, unknown>) };

  // Suporte a formato Meta Lead Ads (`field_data: [{ name, values: [...] }]`)
  if (Array.isArray(obj.field_data)) {
    for (const item of obj.field_data) {
      if (item && typeof item === "object") {
        const k = (item as Record<string, unknown>).name;
        const vals = (item as Record<string, unknown>).values;
        if (typeof k === "string" && Array.isArray(vals) && typeof vals[0] === "string") {
          obj[k] = vals[0];
        }
      }
    }
  }

  const nome =
    texto(obj.nome) ??
    texto(obj.name) ??
    texto(obj.full_name) ??
    texto(obj.cliente) ??
    texto(obj.lead_name);

  const telBruto =
    texto(obj.telefone) ??
    texto(obj.whatsapp) ??
    texto(obj.celular) ??
    texto(obj.phone) ??
    texto(obj.phone_number);

  const telefone = telBruto ? telBruto.replace(/\D/g, "") : "";
  const telefoneNormalizado = telefone.startsWith("55") && telefone.length >= 12 ? telefone.slice(2) : telefone;

  if (!nome || nome.length < 2) {
    return { ok: false, erro: "Campo de nome ausente no payload (esperado: nome, name ou full_name)." };
  }
  if (telefoneNormalizado.length < 10 || telefoneNormalizado.length > 11) {
    return { ok: false, erro: "Telefone inválido ou ausente no payload (esperado: telefone, whatsapp ou phone com DDD)." };
  }

  const email = texto(obj.email) ?? texto(obj.e_mail) ?? null;
  const cpfBruto = texto(obj.cpf) ?? null;
  const cpfDigitos = cpfBruto ? cpfBruto.replace(/\D/g, "") : null;
  const cpf = cpfDigitos && cpfDigitos.length === 11 ? cpfDigitos : null;
  const campanhaMeta = [texto(obj.campaign_name), texto(obj.ad_name)].filter(Boolean).join(" · ");
  const midia =
    campanhaMeta ||
    texto(obj.midia) ||
    texto(obj.utm_campaign) ||
    texto(obj.utm_source) ||
    texto(obj.campanha) ||
    null;
  const mensagem = texto(obj.mensagem) ?? texto(obj.message) ?? texto(obj.observacoes) ?? texto(obj.notes) ?? null;

  return {
    ok: true,
    data: { nome, telefone: telefoneNormalizado, email, cpf, midia, mensagem },
  };
}
