import "server-only";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { mascararCpf } from "@/lib/format";
import { ErroNegocio } from "@/lib/result";
import { escopoLead, type Contexto } from "@/lib/scope";
import { notificar } from "@/modules/notificacoes/notificacoes.service";

export type TermoVisitaResumo = {
  id: string;
  tokenPublico: string;
  clienteNome: string;
  clienteCpf: string | null;
  clienteTelefone: string | null;
  empreendimentoNome: string;
  imovelDescricao: string | null;
  dataVisita: string;
  observacoes: string | null;
  assinaturaDataUrl: string | null;
  assinadoEm: string | null;
  criadoEm: string;
};

function serializar(t: {
  id: string;
  tokenPublico: string;
  clienteNome: string;
  clienteCpf: string | null;
  clienteTelefone: string | null;
  empreendimentoNome: string;
  imovelDescricao: string | null;
  dataVisita: Date;
  observacoes: string | null;
  assinaturaDataUrl: string | null;
  assinadoEm: Date | null;
  criadoEm: Date;
}): TermoVisitaResumo {
  return {
    id: t.id,
    tokenPublico: t.tokenPublico,
    clienteNome: t.clienteNome,
    clienteCpf: t.clienteCpf,
    clienteTelefone: t.clienteTelefone,
    empreendimentoNome: t.empreendimentoNome,
    imovelDescricao: t.imovelDescricao,
    dataVisita: t.dataVisita.toISOString(),
    observacoes: t.observacoes,
    assinaturaDataUrl: t.assinaturaDataUrl,
    assinadoEm: t.assinadoEm ? t.assinadoEm.toISOString() : null,
    criadoEm: t.criadoEm.toISOString(),
  };
}

export async function criarTermoVisita(
  ctx: Contexto,
  dados: {
    leadId: string;
    clienteNome: string;
    clienteCpf?: string | null;
    clienteTelefone?: string | null;
    empreendimentoNome: string;
    imovelDescricao?: string | null;
    dataVisita?: string | null;
    observacoes?: string | null;
    assinaturaDataUrl?: string | null;
  },
): Promise<TermoVisitaResumo> {
  const emp = dados.empreendimentoNome.trim();
  if (!emp) throw new ErroNegocio("Informe o empreendimento ou imóvel visitado.");
  const leadPermitido = await prisma.lead.findFirst({
    where: { AND: [escopoLead(ctx), { id: dados.leadId }] },
    select: { id: true },
  });
  if (!leadPermitido) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
  const assinatura =
    dados.assinaturaDataUrl && dados.assinaturaDataUrl.startsWith("data:image/")
      ? dados.assinaturaDataUrl.slice(0, 250_000)
      : null;

  const dataVisita = dados.dataVisita ? new Date(dados.dataVisita) : new Date();
  const tokenPublico = crypto.randomBytes(12).toString("hex");

  const criado = await prisma.termoVisita.create({
    data: {
      empresaId: ctx.empresaId,
      leadId: dados.leadId,
      corretorId: ctx.usuarioId,
      tokenPublico,
      clienteNome: dados.clienteNome.trim() || "Cliente",
      clienteCpf: dados.clienteCpf?.trim() || null,
      clienteTelefone: dados.clienteTelefone?.trim() || null,
      empreendimentoNome: emp,
      imovelDescricao: dados.imovelDescricao?.trim() || null,
      dataVisita: Number.isNaN(dataVisita.getTime()) ? new Date() : dataVisita,
      observacoes: dados.observacoes?.trim() || null,
      assinaturaDataUrl: assinatura,
      assinadoEm: assinatura ? new Date() : null,
      expiraEm: new Date(Date.now() + 15 * 86_400_000),
    },
  });

  return serializar(criado);
}

export async function listarTermosVisitaLead(ctx: Contexto, leadId: string): Promise<TermoVisitaResumo[]> {
  const leadPermitido = await prisma.lead.findFirst({
    where: { AND: [escopoLead(ctx), { id: leadId }] },
    select: { id: true },
  });
  if (!leadPermitido) return [];
  const linhas = await prisma.termoVisita.findMany({
    where: { empresaId: ctx.empresaId, leadId: leadPermitido.id },
    orderBy: { criadoEm: "desc" },
    take: 20,
  });
  return linhas.map(serializar);
}

export async function obterTermoVisitaPublico(token: string) {
  const termo = await prisma.termoVisita.findUnique({ where: { tokenPublico: token } });
  if (!termo) return null;
  if (termo.revogadoEm) return null;
  if (termo.expiraEm && termo.expiraEm < new Date() && !termo.assinadoEm) return null;
  const [empresa, corretor] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: termo.empresaId }, select: { nome: true, corPrimaria: true } }),
    prisma.usuario.findUnique({ where: { id: termo.corretorId }, select: { nome: true, telefone: true } }),
  ]);
  return {
    ...serializar(termo),
    clienteCpf: termo.clienteCpf ? mascararCpf(termo.clienteCpf) : null,
    empresaNome: empresa?.nome ?? "NT CRM",
    empresaCor: empresa?.corPrimaria ?? "#e3261c",
    corretorNome: corretor?.nome ?? "Corretor",
    corretorTelefone: corretor?.telefone ?? null,
  };
}

export async function assinarTermoVisitaPublico(token: string, assinaturaDataUrl: string, ip?: string | null) {
  if (!assinaturaDataUrl || !assinaturaDataUrl.startsWith("data:image/")) {
    throw new ErroNegocio("Assinatura inválida. Desenhe sua assinatura no quadro antes de confirmar.");
  }
  const termo = await prisma.termoVisita.findUnique({ where: { tokenPublico: token } });
  if (!termo || termo.revogadoEm) throw new ErroNegocio("Termo de visita não encontrado.");
  if (termo.expiraEm && termo.expiraEm < new Date() && !termo.assinadoEm) {
    throw new ErroNegocio("Este link de termo de visita expirou.");
  }
  if (termo.assinadoEm) throw new ErroNegocio("Este termo de visita já foi assinado.");

  const agora = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.termoVisita.update({
      where: { id: termo.id },
      data: {
        assinaturaDataUrl: assinaturaDataUrl.slice(0, 250_000),
        assinadoEm: agora,
        ipAssinatura: ip?.slice(0, 80) ?? null,
      },
    });
    await notificar(tx, {
      empresaId: termo.empresaId,
      usuarioId: termo.corretorId,
      titulo: `✍️ Termo de Visita assinado: ${termo.clienteNome}`,
      texto: `${termo.clienteNome} assinou o termo de visita do imóvel ${termo.empreendimentoNome}.`,
      link: `/corretor/leads/${termo.leadId}`,
    });
  });

  return { assinadoEm: agora.toISOString() };
}
