export type DepoimentoPortal = {
  id: string;
  autor: string;
  perfil: string;
  texto: string;
  nota: number;
};

export type PortalConfig = {
  tituloHero: string;
  subtituloHero: string;
  whatsapp: string;
  instagram: string;
  creci: string;
  endereco: string;
  dominioProprio: string;
  mostrarServicos: boolean;
  mostrarConsorcio: boolean;
  mostrarCalculadora: boolean;
  mostrarDepoimentos: boolean;
  depoimentos: DepoimentoPortal[];
};

export const DEPOIMENTOS_PADRAO: DepoimentoPortal[] = [
  {
    id: "dep-1",
    autor: "Camila & Rodrigo Mendes",
    perfil: "Financiamento Caixa · Casa própria",
    texto: "Conseguimos aprovar nosso financiamento com subsídio e FGTS muito mais rápido do que imaginávamos. Atendimento transparente do começo às chaves!",
    nota: 5,
  },
  {
    id: "dep-2",
    autor: "Marcelo Tavares",
    perfil: "Consórcio Embracon · Imóvel",
    texto: "Planejamos o lance embutido junto com o consultor e fomos contemplados no 4º mês sem pagar juros bancários. Recomendo de olhos fechados.",
    nota: 5,
  },
  {
    id: "dep-3",
    autor: "Fernanda Costa",
    perfil: "Consórcio Nacional Volkswagen · Veículo",
    texto: "Simulação clara, parcela que coube no bolso e suporte total na contemplação até a retirada do carro 0 km.",
    nota: 5,
  },
];

const HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** Normaliza um domínio próprio (remove protocolo, porta, caminho e valida hostname). */
export function normalizarDominioProprio(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const limpo = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split("?")[0]
    .split(":")[0]
    .replace(/\.+$/, "")
    .slice(0, 120);
  if (!limpo || !HOSTNAME_RE.test(limpo)) return "";
  if (limpo === "localhost" || limpo.endsWith(".localhost") || limpo.endsWith(".vercel.app")) return "";
  return limpo;
}

/** Retorna true se o host for um domínio padrão da própria plataforma (não domínio próprio de cliente). */
export function ehHostPadraoPlataforma(hostRaw: string, env: Record<string, string | undefined> = process.env): boolean {
  const host = normalizarDominioProprio(hostRaw);
  if (!host) return true;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".vercel.app")) return true;
  const conhecidos = [env.APP_URL, env.AUTH_URL, env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((v): v is string => Boolean(v))
    .map((v) => normalizarDominioProprio(v))
    .filter(Boolean);
  return conhecidos.some((c) => c === host || `www.${c}` === host || c === `www.${host}`);
}

export function normalizarPortalConfig(raw: unknown): PortalConfig {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const depsRaw = Array.isArray(obj.depoimentos) ? obj.depoimentos : [];
  const depoimentos: DepoimentoPortal[] = depsRaw
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
    .map((d, idx) => ({
      id: typeof d.id === "string" && d.id ? d.id : `dep-${idx + 1}`,
      autor: typeof d.autor === "string" ? d.autor.trim().slice(0, 80) : "",
      perfil: typeof d.perfil === "string" ? d.perfil.trim().slice(0, 80) : "",
      texto: typeof d.texto === "string" ? d.texto.trim().slice(0, 400) : "",
      nota: typeof d.nota === "number" && d.nota >= 1 && d.nota <= 5 ? Math.round(d.nota) : 5,
    }))
    .filter((d) => d.autor.length > 0 && d.texto.length > 0);

  return {
    tituloHero: typeof obj.tituloHero === "string" ? obj.tituloHero.trim().slice(0, 120) : "",
    subtituloHero: typeof obj.subtituloHero === "string" ? obj.subtituloHero.trim().slice(0, 300) : "",
    whatsapp: typeof obj.whatsapp === "string" ? obj.whatsapp.trim().slice(0, 30) : "",
    instagram: typeof obj.instagram === "string" ? obj.instagram.trim().slice(0, 80) : "",
    creci: typeof obj.creci === "string" ? obj.creci.trim().slice(0, 40) : "",
    endereco: typeof obj.endereco === "string" ? obj.endereco.trim().slice(0, 180) : "",
    dominioProprio: normalizarDominioProprio(obj.dominioProprio),
    mostrarServicos: obj.mostrarServicos !== false,
    mostrarConsorcio: obj.mostrarConsorcio !== false,
    mostrarCalculadora: obj.mostrarCalculadora !== false,
    mostrarDepoimentos: obj.mostrarDepoimentos !== false,
    depoimentos,
  };
}
