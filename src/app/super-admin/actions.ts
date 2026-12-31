"use server";

import { revalidatePath } from "next/cache";
import type { StatusAssinatura } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import {
  atualizarEmpresaSuperAdmin,
  estenderTrialSuperAdmin,
  gerarFaturaManualSuperAdmin,
  verificarSuperAdmin,
} from "@/modules/saas/superadmin.service";

export async function atualizarEmpresaSaasAction(
  empresaId: string,
  dados: { plano?: string; ativa?: boolean; statusAssinatura?: StatusAssinatura; bloqueadaMotivo?: string | null },
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new ErroNegocio("Sessão expirada.");
    await atualizarEmpresaSuperAdmin(session.user.id, empresaId, dados);
    revalidatePath("/super-admin");
    return undefined;
  });
}

export async function estenderTrialEmpresaSaasAction(empresaId: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new ErroNegocio("Sessão expirada.");
    await estenderTrialSuperAdmin(session.user.id, empresaId, 14);
    revalidatePath("/super-admin");
    return undefined;
  });
}

export async function gerarFaturaEmpresaSaasAction(empresaId: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new ErroNegocio("Sessão expirada.");
    await gerarFaturaManualSuperAdmin(session.user.id, empresaId);
    revalidatePath("/super-admin");
    return undefined;
  });
}

export async function renomearEmpresaSaasAction(
  empresaId: string,
  nome: string,
  slug: string,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const session = await auth();
    if (!session?.user?.id || !(await verificarSuperAdmin(session.user.id))) {
      throw new ErroNegocio("Acesso restrito ao Super-Admin.");
    }
    const nomeLimpo = nome.trim();
    const slugLimpo = slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (nomeLimpo.length < 2) throw new ErroNegocio("Informe um nome válido.");
    if (slugLimpo.length < 2) throw new ErroNegocio("Informe um slug válido (letras, números e hífen).");

    const conflito = await prisma.empresa.findFirst({
      where: { slug: slugLimpo, id: { not: empresaId } },
      select: { id: true },
    });
    if (conflito) throw new ErroNegocio("Já existe outra empresa usando esse slug.");

    await prisma.empresa.update({
      where: { id: empresaId },
      data: { nome: nomeLimpo, slug: slugLimpo },
    });
    revalidatePath("/super-admin");
    return undefined;
  });
}

export async function excluirEmpresaSaasAction(empresaId: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const session = await auth();
    if (!session?.user?.id || !(await verificarSuperAdmin(session.user.id))) {
      throw new ErroNegocio("Acesso restrito ao Super-Admin.");
    }
    if (session.user.empresaId === empresaId) {
      throw new ErroNegocio("Você não pode excluir a própria empresa em que está logado.");
    }

    // Etapa 8.1: coleta todas as URLs de arquivos da empresa ANTES da transação para apagar após commit
    const [docsEmpresa, msgsEmpresa] = await Promise.all([
      prisma.documento.findMany({ where: { empresaId }, select: { url: true } }),
      prisma.mensagem.findMany({ where: { empresaId, anexoUrl: { not: null } }, select: { anexoUrl: true } }),
    ]);
    const urlsEmpresa = Array.from(
      new Set([
        ...docsEmpresa.map((d) => d.url),
        ...msgsEmpresa.map((m) => m.anexoUrl).filter((u): u is string => Boolean(u)),
      ]),
    );

    await prisma.$transaction(async (tx) => {
      await tx.usuario.updateMany({ where: { empresaId }, data: { imobiliariaId: null, correspondenteId: null, pessoaId: null } });
      await tx.modeloContrato.updateMany({ where: { empresaId }, data: { empreendimentoId: null } });
      await tx.usuarioPerfil.deleteMany({ where: { usuario: { empresaId } } });
      await tx.notificacao.deleteMany({ where: { empresaId } });
      await tx.historico.deleteMany({ where: { empresaId } });
      await tx.documento.deleteMany({ where: { empresaId } });
      await tx.mensagem.deleteMany({ where: { empresaId } });
      await tx.tarefa.deleteMany({ where: { empresaId } });
      await tx.interacao.deleteMany({ where: { empresaId } });
      await tx.contratoLocacao.deleteMany({ where: { empresaId } });
      await tx.envioDocumentoToken.deleteMany({ where: { empresaId } });
      await tx.treinamentoVideo.deleteMany({ where: { empresaId } });
      await tx.seguroImobiliario.deleteMany({ where: { empresaId } });
      await tx.indiceReajuste.deleteMany({ where: { empresaId } });
      await tx.assinaturaDocumento.deleteMany({ where: { empresaId } });
      await tx.lancamentoFinanceiro.deleteMany({ where: { empresaId } });
      await tx.chaveMovimentacao.deleteMany({ where: { empresaId } });
      await tx.grupoPermissao.deleteMany({ where: { empresaId } });
      await tx.metaComercial.deleteMany({ where: { empresaId } });
      await tx.imovelAvulso.deleteMany({ where: { empresaId } });
      await tx.comunicado.deleteMany({ where: { empresaId } });
      await tx.materialEmpreendimento.deleteMany({ where: { empresaId } });
      await tx.templateMensagem.deleteMany({ where: { empresaId } });
      await tx.faturaSaaS.deleteMany({ where: { empresaId } });
      await tx.analiseIA.deleteMany({ where: { empresaId } });
      await tx.pesquisaSatisfacao.deleteMany({ where: { empresaId } });
      await tx.pesquisaAtendimento.deleteMany({ where: { empresaId } });
      await tx.chamadoAssistencia.deleteMany({ where: { empresaId } });
      await tx.comissaoConsorcio.deleteMany({ where: { empresaId } });
      await tx.simulacaoConsorcio.deleteMany({ where: { empresaId } });
      await tx.grupoConsorcio.deleteMany({ where: { empresaId } });
      await tx.consorcioCota.deleteMany({ where: { empresaId } });
      await tx.cartaContempladaVitrine.deleteMany({ where: { empresaId } });
      await tx.simulacaoFinanciamento.deleteMany({ where: { empresaId } });
      await tx.termoVisita.deleteMany({ where: { empresaId } });
      await tx.cartaoBio.deleteMany({ where: { empresaId } });
      await tx.comparadorProposta.deleteMany({ where: { empresaId } });
      await tx.investimentoMarketing.deleteMany({ where: { empresaId } });
      await tx.equipeSquad.deleteMany({ where: { empresaId } });
      await tx.pushSubscription.deleteMany({ where: { empresaId } });
      await tx.logSistema.deleteMany({ where: { empresaId } });
      await tx.etapaObra.deleteMany({ where: { empresaId } });
      await tx.boleto.deleteMany({ where: { empresaId } });
      await tx.integracaoLog.deleteMany({ where: { empresaId } });
      await tx.integracaoConfig.deleteMany({ where: { empresaId } });
      await tx.webhookLog.deleteMany({ where: { empresaId } });
      await tx.webhookEntrada.deleteMany({ where: { empresaId } });
      await tx.plantao.deleteMany({ where: { empresaId } });
      await tx.filaDistribuicao.deleteMany({ where: { empresaId } });
      await tx.cessao.deleteMany({ where: { empresaId } });
      await tx.comissao.deleteMany({ where: { empresaId } });
      await tx.pagamentoLote.deleteMany({ where: { empresaId } });
      await tx.comissaoRegra.deleteMany({ where: { empresaId } });
      await tx.repasse.deleteMany({ where: { empresaId } });
      await tx.contrato.deleteMany({ where: { empresaId } });
      await tx.modeloContrato.deleteMany({ where: { empresaId } });
      await tx.reserva.deleteMany({ where: { empresaId } });
      await tx.preCadastro.deleteMany({ where: { empresaId } });
      await tx.tabelaPreco.deleteMany({ where: { empresaId } });
      await tx.lead.deleteMany({ where: { empresaId } });
      await tx.pessoa.deleteMany({ where: { empresaId } });
      await tx.empreendimento.deleteMany({ where: { empresaId } });
      await tx.workflowSituacao.deleteMany({ where: { empresaId } });
      await tx.imobiliaria.deleteMany({ where: { empresaId } });
      await tx.correspondente.deleteMany({ where: { empresaId } });
      await tx.usuario.deleteMany({ where: { empresaId } });
      await tx.empresa.delete({ where: { id: empresaId } });
    });

    if (urlsEmpresa.length > 0) {
      const { apagarArquivo } = await import("@/lib/storage");
      const { registrarLogSistema } = await import("@/modules/auditoria/auditoria.service");
      const resultados = await Promise.allSettled(urlsEmpresa.map((u) => apagarArquivo(u)));
      resultados.forEach((r, idx) => {
        if (r.status === "rejected") {
          void registrarLogSistema({
            usuarioId: session.user.id,
            perfil: "SUPER_ADMIN",
            nivel: "ERROR",
            categoria: "SISTEMA",
            modulo: "Storage",
            acao: "falha_exclusao_arquivo_empresa",
            entidade: "Empresa",
            entidadeId: empresaId,
            mensagem: "Falha ao remover arquivo do storage após exclusão de empresa (marcado para nova tentativa).",
            detalhes: `url=${urlsEmpresa[idx]} | erro=${r.reason instanceof Error ? r.reason.message : String(r.reason)}`,
          });
        }
      });
    }

    revalidatePath("/super-admin");
    return undefined;
  });
}
