import "server-only";
import { promises as dns } from "node:dns";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { ehHostPadraoPlataforma, normalizarDominioProprio, normalizarPortalConfig } from "./portal-config";

type EntradaDominio = { id: string; slug: string; nome: string; dominio: string };

const CACHE_TTL_MS = 60_000;
let cacheDominios: { ate: number; itens: EntradaDominio[] } | null = null;

export function invalidarCacheDominios() {
  cacheDominios = null;
}

async function listarDominiosAtivos(): Promise<EntradaDominio[]> {
  const agora = Date.now();
  if (cacheDominios && cacheDominios.ate > agora) return cacheDominios.itens;
  const empresas = await prisma.empresa.findMany({
    where: { ativa: true },
    select: { id: true, slug: true, nome: true, portalConfig: true },
  });
  const itens: EntradaDominio[] = [];
  for (const e of empresas) {
    const dom = normalizarPortalConfig(e.portalConfig).dominioProprio;
    if (dom) itens.push({ id: e.id, slug: e.slug, nome: e.nome, dominio: dom });
  }
  cacheDominios = { ate: agora + CACHE_TTL_MS, itens };
  return itens;
}

function semWww(d: string): string {
  return d.startsWith("www.") ? d.slice(4) : d;
}

/** Resolve qual imobiliária corresponde a um domínio próprio acessado no cabeçalho Host. */
export async function buscarEmpresaPorDominio(hostBruto: string | null | undefined) {
  const host = normalizarDominioProprio(hostBruto);
  if (!host || ehHostPadraoPlataforma(host)) return null;
  const alvo = semWww(host);
  const lista = await listarDominiosAtivos();
  const achada = lista.find((e) => semWww(e.dominio) === alvo);
  return achada ? { id: achada.id, slug: achada.slug, nome: achada.nome } : null;
}

/** Verifica se o domínio próprio já está apontado corretamente para a Vercel via DNS (CNAME ou A). */
export async function verificarDnsDominio(dominioRaw: string) {
  const dominio = normalizarDominioProprio(dominioRaw);
  if (!dominio) {
    throw new ErroNegocio("Informe um domínio válido (ex.: crm.suaimobiliaria.com.br).");
  }
  const [cname, a] = await Promise.all([
    dns.resolveCname(dominio).catch(() => [] as string[]),
    dns.resolve4(dominio).catch(() => [] as string[]),
  ]);
  const cnameOk = cname.some((c) => /vercel-dns\.com\.?$|vercel\.app\.?$/i.test(c));
  const aOk = a.some((ip) => ip === "76.76.21.21" || ip.startsWith("76.76.21.") || ip.startsWith("64.29.17."));
  const configurado = cnameOk || aOk;

  return {
    dominio,
    configurado,
    registros: { cname, a },
    mensagem: configurado
      ? `DNS de ${dominio} apontado corretamente para a plataforma!`
      : `Ainda não detectamos apontamento para a Vercel em ${dominio}. Configure CNAME → cname.vercel-dns.com (ou A → 76.76.21.21) e aguarde a propagação.`,
  };
}
