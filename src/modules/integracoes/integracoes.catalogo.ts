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
