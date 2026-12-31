"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { mascararCpf } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { exigirLimiteIpAction, extrairIpHeaders } from "@/lib/protecao-ip";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { escopoPreCadastro } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { extrairEAplicarOcrDocumento, type DadosOcrDocumento } from "@/modules/ia/ia.ocr";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";

/** Item 12: Executa OCR inteligente com IA em um documento da pasta e preenche campos vazios. */
export async function lerDocumentoOcrAction(
  perfil: Perfil,
  preCadastroId: string,
  documentoId: string,
): Promise<Resultado<{ extraido: DadosOcrDocumento; camposAtualizados: string[] }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const res = await extrairEAplicarOcrDocumento(ctx, preCadastroId, documentoId);
    revalidatePath(`${PAINEIS[perfil].rota}/pre-cadastros/${preCadastroId}`);
    return res;
  });
}

/** Item 13: Gera ou recupera o link público de rastreio da pasta para o cliente (/acompanhar/[token]). */
export async function gerarLinkAcompanhamentoAction(
  perfil: Perfil,
  preCadastroId: string,
): Promise<Resultado<{ token: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const pc = await prisma.preCadastro.findFirst({
      where: { AND: [escopoPreCadastro(ctx), { id: preCadastroId }] },
      select: { id: true, tokenAcompanhamento: true, tokenAcompanhamentoExpiraEm: true },
    });
    if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado.");
    if (pc.tokenAcompanhamento && (!pc.tokenAcompanhamentoExpiraEm || pc.tokenAcompanhamentoExpiraEm > new Date())) {
      return { token: pc.tokenAcompanhamento };
    }

    const token = randomBytes(14).toString("hex");
    await prisma.preCadastro.update({
      where: { id: pc.id },
      data: {
        tokenAcompanhamento: token,
        tokenAcompanhamentoExpiraEm: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    return { token };
  });
}

/** Item 14: Gera o termo de Autorização de Consulta de Crédito / LGPD com assinatura digital para a pasta. */
export async function gerarAutorizacaoCreditoAction(
  perfil: Perfil,
  preCadastroId: string,
): Promise<Resultado<{ token: string; status: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const [pc, empresa] = await Promise.all([
      prisma.preCadastro.findFirst({
        where: { AND: [escopoPreCadastro(ctx), { id: preCadastroId }] },
        include: {
          pessoa: { select: { nome: true, cpf: true, email: true } },
          empreendimento: { select: { nome: true } },
        },
      }),
      prisma.empresa.findUnique({ where: { id: ctx.empresaId }, select: { nome: true } }),
    ]);
    if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado.");

    const existente = await prisma.assinaturaDocumento.findFirst({
      where: { empresaId: ctx.empresaId, preCadastroId: pc.id },
      orderBy: { criadoEm: "desc" },
      select: { id: true, token: true, status: true, expiraEm: true, revogadoEm: true },
    });
    // Etapa 8.7: só reaproveita se já assinada, ou se pendente e ainda válida (não expirada/revogada)
    const agora = new Date();
    const pendenteValida =
      existente &&
      existente.status === "PENDENTE" &&
      !existente.revogadoEm &&
      (!existente.expiraEm || existente.expiraEm > agora);
    if (existente && (existente.status === "ASSINADO" || pendenteValida)) {
      return { token: existente.token, status: existente.status };
    }
    if (existente && existente.status === "PENDENTE") {
      await prisma.assinaturaDocumento.update({
        where: { id: existente.id },
        data: { status: "EXPIRADO" },
      });
    }

    const conteudoTexto = `AUTORIZAÇÃO DE CONSULTA DE CRÉDITO E TRATAMENTO DE DADOS (LGPD)

Eu, ${pc.pessoa.nome}${pc.pessoa.cpf ? `, portador(a) do CPF ${mascararCpf(pc.pessoa.cpf)}` : ""}, autorizo expressamente a ${empresa?.nome ?? "Imobiliária"} e seus correspondentes bancários credenciados a:

1. Consultar minhas informações cadastrais, restritivas e de crédito junto à Caixa Econômica Federal, instituições financeiras parceiras, SCR (Sistema de Informações de Crédito do Banco Central), SPC e Serasa, exclusivamente para fins de análise e aprovação de financiamento imobiliário${pc.empreendimento?.nome ? ` referente ao empreendimento ${pc.empreendimento.nome}` : ""}.
2. Tratar e armazenar os documentos pessoais e financeiros fornecidos por mim em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
3. Compartilhar o status da minha análise com o corretor responsável pelo meu atendimento.

Declaro serem verdadeiras todas as informações e documentos apresentados.`;

    const token = randomBytes(16).toString("hex");
    const hashSha256 = createHash("sha256").update(conteudoTexto).digest("hex");

    const doc = await prisma.assinaturaDocumento.create({
      data: {
        empresaId: ctx.empresaId,
        preCadastroId: pc.id,
        token,
        titulo: `Autorização de Consulta de Crédito & LGPD — ${pc.pessoa.nome}`,
        conteudoTexto,
        hashSha256,
        signatarioNome: pc.pessoa.nome,
        signatarioEmail: pc.pessoa.email,
        signatarioCpf: pc.pessoa.cpf?.replace(/\D/g, "") || null,
        status: "PENDENTE",
        expiraEm: new Date(Date.now() + 15 * 86_400_000),
      },
      select: { token: true, status: true },
    });

    return doc;
  });
}

/** Item 14 (público): Registra a assinatura digital do cliente na Autorização de Crédito/LGPD. */
export async function assinarAutorizacaoCreditoPublicaAction(
  token: string,
  assinaturaImagem: string,
  cpfConfirmado?: string,
): Promise<Resultado<{ assinadoEm: string }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "assinar_credito",
      rota: "/assinar-credito",
      limite: 15,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    if (!assinaturaImagem.startsWith("data:image/png;base64,")) {
      throw new ErroNegocio("Por favor, assine no quadro antes de confirmar.");
    }
    const doc = await prisma.assinaturaDocumento.findUnique({
      where: { token },
    });
    if (!doc) throw new ErroNegocio("Documento não encontrado.");
    if (doc.status === "CANCELADO" || doc.revogadoEm) {
      throw new ErroNegocio("Este link de autorização foi cancelado ou revogado.");
    }
    if (doc.expiraEm && doc.expiraEm < new Date() && doc.status !== "ASSINADO") {
      throw new ErroNegocio("Este link de autorização expirou. Solicite um novo ao seu corretor.");
    }
    if (doc.status === "ASSINADO") {
      return { assinadoEm: (doc.assinadoEm ?? new Date()).toISOString() };
    }
    const cpfEsperado = doc.signatarioCpf?.replace(/\D/g, "") ?? "";
    const cpfDigitos = cpfConfirmado?.replace(/\D/g, "") ?? "";
    if (cpfEsperado.length === 11 && cpfDigitos !== cpfEsperado) {
      throw new ErroNegocio("O CPF informado não confere com o cadastro do titular.");
    }

    const h = await headers();
    const ip = await extrairIpHeaders();
    const ua = h.get("user-agent")?.slice(0, 200) || null;
    const agora = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.assinaturaDocumento.update({
        where: { id: doc.id },
        data: {
          status: "ASSINADO",
          cpfInformado: cpfDigitos || null,
          assinadoEm: agora,
          assinaturaIp: ip,
          assinaturaUserAgent: ua,
          assinaturaImagem: assinaturaImagem.slice(0, 120_000),
        },
      });

      if (doc.preCadastroId) {
        const pc = await tx.preCadastro.findUnique({
          where: { id: doc.preCadastroId },
          select: { id: true, corretorId: true, pessoa: { select: { nome: true } } },
        });
        if (pc) {
          await notificar(tx, {
            empresaId: doc.empresaId,
            usuarioId: pc.corretorId,
            titulo: `✍️ ${pc.pessoa.nome} assinou a Autorização LGPD/Crédito`,
            texto: "Termo assinado digitalmente com IP e hash SHA-256.",
            link: `${PAINEIS.CORRETOR.rota}/pre-cadastros/${pc.id}`,
          });
          await notificarLideranca(tx, {
            empresaId: doc.empresaId,
            excluirIds: [pc.corretorId],
            titulo: `✍️ Autorização LGPD assinada (${pc.pessoa.nome})`,
            texto: "Cliente assinou digitalmente a autorização de consulta de crédito.",
            linkGestor: `${PAINEIS.GESTOR.rota}/pre-cadastros/${pc.id}`,
          });
        }
      }
    });

    revalidatePath(`/assinar-credito/${token}`);
    return { assinadoEm: agora.toISOString() };
  });
}
