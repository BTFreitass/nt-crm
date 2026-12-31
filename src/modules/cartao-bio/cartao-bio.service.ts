import "server-only";
import { parseValorMonetario } from "@/lib/numero";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import type { LinkBioItem } from "./temas-bio";

export type CartaoBioDados = {
  id: string;
  slug: string;
  nome: string;
  subtitulo: string | null;
  creci: string | null;
  bio: string | null;
  avatarDataUrl: string | null;
  whatsapp: string | null;
  instagram: string | null;
  email: string | null;
  tema: string;
  estiloBotao: string;
  formatoBotao: string;
  links: LinkBioItem[];
  mostrarFormularioLead: boolean;
  mostrarVitrine: boolean;
  ativo: boolean;
  visualizacoes: number;
  cliques: number;
  empresaNome: string;
  empresaSlug: string;
};

function gerarSlugBase(nome: string): string {
  const base = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return base || "corretor";
}

function normalizarLinks(raw: unknown): LinkBioItem[] {
  if (!Array.isArray(raw)) return [];
  const res: LinkBioItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const titulo = String(o.titulo ?? "").trim();
    const url = String(o.url ?? "").trim();
    if (!titulo || !url) continue;
    res.push({ titulo: titulo.slice(0, 80), url: url.slice(0, 400), destaque: Boolean(o.destaque) });
    if (res.length >= 12) break;
  }
  return res;
}

/** Obtém ou cria automaticamente o Cartão Digital / Link na Bio do usuário logado. */
export async function obterOuCriarMeuCartaoBio(ctx: Contexto): Promise<CartaoBioDados> {
  const [usuario, empresa, existente] = await Promise.all([
    prisma.usuario.findUniqueOrThrow({
      where: { id: ctx.usuarioId },
      select: { id: true, nome: true, email: true, telefone: true },
    }),
    prisma.empresa.findUniqueOrThrow({
      where: { id: ctx.empresaId },
      select: { nome: true, slug: true },
    }),
    prisma.cartaoBio.findUnique({ where: { usuarioId: ctx.usuarioId } }),
  ]);

  if (existente) {
    return {
      ...existente,
      links: normalizarLinks(existente.links),
      empresaNome: empresa.nome,
      empresaSlug: empresa.slug,
    };
  }

  let slug = gerarSlugBase(usuario.nome);
  const conflito = await prisma.cartaoBio.findUnique({ where: { slug }, select: { id: true } });
  if (conflito) {
    slug = `${slug}-${usuario.id.slice(-4)}`;
  }

  const criado = await prisma.cartaoBio.create({
    data: {
      empresaId: ctx.empresaId,
      usuarioId: ctx.usuarioId,
      slug,
      nome: usuario.nome,
      subtitulo: `Consultor Imobiliário · ${empresa.nome}`,
      bio: "Te ajudo a conquistar o seu imóvel com aprovação facilitada na Caixa e as melhores condições.",
      whatsapp: usuario.telefone,
      email: usuario.email,
      tema: "noite",
      estiloBotao: "fill",
      formatoBotao: "pill",
      links: [],
      mostrarFormularioLead: true,
      mostrarVitrine: true,
      ativo: true,
    },
  });

  return {
    ...criado,
    links: [],
    empresaNome: empresa.nome,
    empresaSlug: empresa.slug,
  };
}

export async function salvarMeuCartaoBio(
  ctx: Contexto,
  dados: {
    slug: string;
    nome: string;
    subtitulo?: string | null;
    creci?: string | null;
    bio?: string | null;
    avatarDataUrl?: string | null;
    whatsapp?: string | null;
    instagram?: string | null;
    email?: string | null;
    tema: string;
    estiloBotao: string;
    formatoBotao: string;
    links: LinkBioItem[];
    mostrarFormularioLead: boolean;
    mostrarVitrine: boolean;
    ativo: boolean;
  },
) {
  const atual = await obterOuCriarMeuCartaoBio(ctx);
  const slugLimpo = gerarSlugBase(dados.slug);
  if (slugLimpo.length < 2) throw new ErroNegocio("Escolha um endereço (slug) com pelo menos 2 caracteres.");

  if (slugLimpo !== atual.slug) {
    const conflito = await prisma.cartaoBio.findFirst({
      where: { slug: slugLimpo, id: { not: atual.id } },
      select: { id: true },
    });
    if (conflito) throw new ErroNegocio("Este endereço já está em uso por outro corretor. Escolha outro.");
  }

  const avatar =
    dados.avatarDataUrl && dados.avatarDataUrl.startsWith("data:image/")
      ? dados.avatarDataUrl.slice(0, 350_000)
      : dados.avatarDataUrl === ""
        ? null
        : atual.avatarDataUrl;

  await prisma.cartaoBio.update({
    where: { id: atual.id },
    data: {
      slug: slugLimpo,
      nome: dados.nome.trim() || atual.nome,
      subtitulo: dados.subtitulo?.trim() || null,
      creci: dados.creci?.trim() || null,
      bio: dados.bio?.trim() || null,
      avatarDataUrl: avatar,
      whatsapp: dados.whatsapp?.trim() || null,
      instagram: dados.instagram?.trim() || null,
      email: dados.email?.trim() || null,
      tema: dados.tema || "noite",
      estiloBotao: dados.estiloBotao || "fill",
      formatoBotao: dados.formatoBotao || "pill",
      links: normalizarLinks(dados.links),
      mostrarFormularioLead: Boolean(dados.mostrarFormularioLead),
      mostrarVitrine: Boolean(dados.mostrarVitrine),
      ativo: Boolean(dados.ativo),
    },
  });

  return { slug: slugLimpo };
}

export async function obterCartaoBioPublico(slug: string): Promise<CartaoBioDados | null> {
  const limpo = decodeURIComponent(slug).trim().toLowerCase();
  const cartao = await prisma.cartaoBio.findFirst({
    where: { slug: { equals: limpo, mode: "insensitive" } },
  });
  if (!cartao || !cartao.ativo) return null;

  // Etapa 8.10: se o dono do cartão foi excluído ou desativado, tira a página do ar
  const dono = await prisma.usuario.findUnique({
    where: { id: cartao.usuarioId },
    select: { ativo: true },
  });
  if (!dono || !dono.ativo) return null;

  const [empresa] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: cartao.empresaId }, select: { nome: true, slug: true } }),
    prisma.cartaoBio
      .update({ where: { id: cartao.id }, data: { visualizacoes: { increment: 1 } } })
      .catch(() => null),
  ]);

  return {
    ...cartao,
    visualizacoes: cartao.visualizacoes + 1,
    links: normalizarLinks(cartao.links),
    empresaNome: empresa?.nome ?? "NT CRM",
    empresaSlug: empresa?.slug ?? "",
  };
}

/** Captura um lead direto do Cartão Digital / Link na Bio e já cai no Kanban do corretor dono do cartão! */
export async function capturarLeadCartaoBio(
  slug: string,
  dados: { nome: string; telefone: string; renda?: string; interesse?: string },
) {
  const nome = dados.nome.trim();
  const telefone = dados.telefone.replace(/\D/g, "");
  if (nome.length < 2) throw new ErroNegocio("Informe seu nome completo.");
  if (telefone.length < 10) throw new ErroNegocio("Informe seu WhatsApp com DDD.");

  const cartao = await prisma.cartaoBio.findUnique({ where: { slug: slug.toLowerCase() } });
  if (!cartao || !cartao.ativo) throw new ErroNegocio("Cartão não encontrado.");

  const dono = await prisma.usuario.findUnique({
    where: { id: cartao.usuarioId },
    select: { ativo: true },
  });
  if (!dono || !dono.ativo) throw new ErroNegocio("Cartão não encontrado.");

  const [situacaoInicial, empreendimento] = await Promise.all([
    prisma.workflowSituacao.findFirst({
      where: { empresaId: cartao.empresaId, processo: "LEAD", ativa: true },
      orderBy: { ordem: "asc" },
      select: { id: true },
    }),
    prisma.empreendimento.findFirst({
      where: { empresaId: cartao.empresaId, ativo: true },
      orderBy: { criadoEm: "asc" },
      select: { id: true },
    }),
  ]);
  if (!situacaoInicial) throw new ErroNegocio("Empresa sem funil de leads configurado.");

  const rendaBruta = dados.renda ? parseValorMonetario(dados.renda) : NaN;
  const rendaNum = Number.isFinite(rendaBruta) && rendaBruta > 0 ? rendaBruta : null;
  const obs = [
    "Captado pelo Cartão Digital / Link na Bio & NFC",
    dados.interesse?.trim() ? `Interesse: ${dados.interesse.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  await prisma.$transaction(async (tx) => {
    // SEG-05 / FUN-08: formulário público (sem CPF) nunca anexa uma Pessoa de outro corretor
    // nem uma Pessoa que já tenha CPF preenchido, evitando exposição de dados ou mistura de cônjuges.
    const pessoa = await tx.pessoa.create({
      data: {
        empresaId: cartao.empresaId,
        nome,
        telefone,
        rendaFamiliar: rendaNum,
        observacoes: obs,
      },
      select: { id: true },
    });

    const lead = await tx.lead.create({
      data: {
        empresaId: cartao.empresaId,
        pessoaId: pessoa.id,
        empreendimentoId: empreendimento?.id ?? null,
        corretorId: cartao.usuarioId,
        situacaoId: situacaoInicial.id,
        origem: "Link na Bio / NFC",
      },
      select: { id: true },
    });

    await tx.cartaoBio.update({
      where: { id: cartao.id },
      data: { cliques: { increment: 1 } },
    });

    await notificar(tx, {
      empresaId: cartao.empresaId,
      usuarioId: cartao.usuarioId,
      titulo: `📲 Novo lead no seu Cartão Digital: ${nome}`,
      texto: `${nome} pediu contato pelo seu Link na Bio / NFC${dados.interesse ? ` (${dados.interesse})` : ""}!`,
      link: `/corretor/leads/${lead.id}`,
    });
  });

  return { ok: true };
}
