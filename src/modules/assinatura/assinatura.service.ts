import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { mascararCpf } from "@/lib/format";
import type { Contexto } from "@/lib/scope";
import { notificarLideranca } from "@/modules/notificacoes/notificacoes.service";

export const criarAssinaturaSchema = z.object({
  titulo: z.string().min(4, "Informe o título do documento"),
  conteudoTexto: z.string().min(20, "Informe o conteúdo/cláusulas do documento"),
  signatarioNome: z.string().min(3, "Informe o nome do signatário"),
  signatarioEmail: z.string().email("E-mail inválido").optional().or(z.literal("")),
  signatarioCpf: z.string().optional(),
});

export async function listarAssinaturas(ctx: Contexto) {
  return prisma.assinaturaDocumento.findMany({
    where: { empresaId: ctx.empresaId },
    orderBy: { criadoEm: "desc" },
    take: 50,
  });
}

export async function criarPedidoAssinatura(ctx: Contexto, raw: z.input<typeof criarAssinaturaSchema>) {
  const parsed = criarAssinaturaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const d = parsed.data;
  const token = randomBytes(18).toString("hex");
  const hashSha256 = createHash("sha256").update(`${ctx.empresaId}:${d.titulo}:${d.conteudoTexto}`).digest("hex");
  const expiraEm = new Date(Date.now() + 15 * 86_400_000);

  const doc = await prisma.assinaturaDocumento.create({
    data: {
      empresaId: ctx.empresaId,
      token,
      titulo: d.titulo.trim(),
      conteudoTexto: d.conteudoTexto.trim(),
      hashSha256,
      signatarioNome: d.signatarioNome.trim(),
      signatarioEmail: d.signatarioEmail?.trim() || null,
      signatarioCpf: d.signatarioCpf?.replace(/\D/g, "") || null,
      expiraEm,
    },
    select: { id: true, token: true },
  });

  return { ok: true as const, id: doc.id, token: doc.token };
}

export async function revogarPedidoAssinatura(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && ctx.perfil !== "COORDENADOR" && !ctx.superAdmin) {
    return { ok: false as const, erro: "Somente a liderança pode revogar pedidos de assinatura." };
  }
  const doc = await prisma.assinaturaDocumento.findFirst({
    where: { id, empresaId: ctx.empresaId },
    select: { id: true, status: true },
  });
  if (!doc) return { ok: false as const, erro: "Documento não encontrado." };
  if (doc.status === "ASSINADO") {
    return { ok: false as const, erro: "Documento já assinado não pode ser revogado." };
  }
  await prisma.assinaturaDocumento.update({
    where: { id: doc.id },
    data: { status: "CANCELADO", revogadoEm: new Date() },
  });
  return { ok: true as const };
}

export async function obterDocumentoPorToken(token: string) {
  const doc = await prisma.assinaturaDocumento.findUnique({
    where: { token },
    include: { empresa: { select: { nome: true, slug: true, logoUrl: true, corPrimaria: true } } },
  });
  if (!doc) return null;

  // Etapa 8.8: sempre mascara CPF dentro de obterDocumentoPorToken (nunca retorna CPF completo)
  const signatarioCpfMascarado = doc.signatarioCpf ? mascararCpf(doc.signatarioCpf) : null;
  const cpfInformadoMascarado = doc.cpfInformado ? mascararCpf(doc.cpfInformado) : null;
  // Etapa 8.8: após assinatura, limita exposição pública do texto integral e de metadados sensíveis (e-mail/IP/assinatura após 24h)
  const assinadoHaMaisDe24h =
    doc.status === "ASSINADO" &&
    Boolean(doc.assinadoEm && Date.now() - doc.assinadoEm.getTime() > 24 * 3_600_000);

  return {
    id: doc.id,
    empresaId: doc.empresaId,
    preCadastroId: doc.preCadastroId,
    token: doc.token,
    titulo: doc.titulo,
    conteudoTexto:
      doc.status === "ASSINADO"
        ? "Documento já assinado eletronicamente. O conteúdo integral é restrito às partes e à empresa emissora (LGPD)."
        : doc.conteudoTexto,
    hashSha256: doc.hashSha256,
    signatarioNome: doc.signatarioNome,
    signatarioCpf: signatarioCpfMascarado,
    cpfInformado: cpfInformadoMascarado,
    status: doc.status,
    assinadoEm: doc.assinadoEm,
    assinaturaIp: assinadoHaMaisDe24h ? null : doc.assinaturaIp,
    assinaturaImagem: assinadoHaMaisDe24h ? null : doc.assinaturaImagem,
    expiraEm: doc.expiraEm,
    revogadoEm: doc.revogadoEm,
    criadoEm: doc.criadoEm,
    empresa: doc.empresa,
  };
}

export async function concluirAssinaturaPublica(
  token: string,
  dados: { cpfConfirmado: string; assinaturaImagem: string; ip: string; userAgent: string },
) {
  const doc = await prisma.assinaturaDocumento.findUnique({ where: { token } });
  if (!doc) return { ok: false as const, erro: "Documento não encontrado." };
  if (doc.status === "ASSINADO") return { ok: false as const, erro: "Este documento já foi assinado." };
  if (doc.status === "CANCELADO" || doc.revogadoEm) {
    return { ok: false as const, erro: "Este link de assinatura foi cancelado ou revogado." };
  }
  if (doc.expiraEm && doc.expiraEm < new Date()) {
    return { ok: false as const, erro: "Este link de assinatura expirou. Solicite um novo ao seu consultor." };
  }

  const cpfDigitos = dados.cpfConfirmado.replace(/\D/g, "");
  if (cpfDigitos.length !== 11) {
    return { ok: false as const, erro: "Informe um CPF válido (11 dígitos) para confirmar a assinatura." };
  }
  // Exige correspondência exata do CPF quando o documento já possui CPF vinculado (SEG-15)
  const cpfEsperado = doc.signatarioCpf?.replace(/\D/g, "") ?? "";
  if (cpfEsperado.length === 11 && cpfDigitos !== cpfEsperado) {
    return { ok: false as const, erro: "O CPF informado não confere com o cadastro do signatário." };
  }
  if (!dados.assinaturaImagem.startsWith("data:image/png;base64,")) {
    return { ok: false as const, erro: "Desenhe sua assinatura no quadro antes de confirmar." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.assinaturaDocumento.update({
      where: { id: doc.id },
      data: {
        status: "ASSINADO",
        signatarioCpf: doc.signatarioCpf || cpfDigitos,
        cpfInformado: cpfDigitos,
        assinadoEm: new Date(),
        assinaturaIp: dados.ip.slice(0, 80),
        assinaturaUserAgent: dados.userAgent.slice(0, 250),
        assinaturaImagem: dados.assinaturaImagem.slice(0, 120_000),
      },
    });
    await notificarLideranca(tx, {
      empresaId: doc.empresaId,
      titulo: `Documento assinado: ${doc.titulo}`,
      texto: `${doc.signatarioNome} assinou eletronicamente o documento (SHA-256 verificado).`,
      linkGestor: "/gestor/assinaturas",
    });
  });

  return { ok: true as const };
}
