import "server-only";
import { randomUUID } from "node:crypto";
import type { StatusDocumento } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoComissao, escopoLead, escopoPreCadastro, escopoRepasse, escopoReserva, type Contexto } from "@/lib/scope";
import { TAMANHO_MAXIMO, TIPOS_ACEITOS, apagarArquivo, nomeSeguro, salvarArquivo } from "@/lib/storage";
import { validarMagicBytesDocumento } from "@/lib/magic-bytes";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { ehEtapaBloqueadaParaCorretor, mensagemBloqueioCorretor } from "@/modules/workflow/bloqueio-corretor";
import {
  DOCUMENTOS_PF,
  DOCUMENTOS_PJ,
  DOCUMENTOS_PROCESSO,
  TIPO_COMPROVANTE_APROVACAO,
  TIPO_COMPROVANTE_CONDICIONADO,
  TIPO_COMPROVANTE_RESTRICAO,
  TODOS_TIPOS_DOCUMENTO,
  inferirCategoriaDocumento,
  type CategoriaDocumento,
} from "./catalogo-pf-pj";
import { checklistInteligentePorPerfil, documentoCorrespondeItem } from "./checklist-perfil";

export type EntidadeDoc = "Lead" | "PreCadastro" | "Reserva" | "Repasse" | "Comissao";

export { DOCUMENTOS_PF, DOCUMENTOS_PJ, DOCUMENTOS_PROCESSO };
export const TIPOS_DOCUMENTO = TODOS_TIPOS_DOCUMENTO;

/** Garante que o perfil enxerga o registro dono dos documentos. */
export async function exigirAcessoEntidade(ctx: Contexto, entidade: EntidadeDoc, id: string) {
  const achou =
    entidade === "Lead"
      ? await prisma.lead.findFirst({ where: { AND: [escopoLead(ctx), { id }] }, select: { id: true } })
      : entidade === "PreCadastro"
        ? await prisma.preCadastro.findFirst({ where: { AND: [escopoPreCadastro(ctx), { id }] }, select: { id: true } })
        : entidade === "Reserva"
          ? await prisma.reserva.findFirst({ where: { AND: [escopoReserva(ctx), { id }] }, select: { id: true } })
          : entidade === "Repasse"
            ? await prisma.repasse.findFirst({ where: { AND: [escopoRepasse(ctx), { id }] }, select: { id: true } })
            : await prisma.comissao.findFirst({ where: { AND: [escopoComissao(ctx), { id }] }, select: { id: true } });
  if (!achou) throw new ErroNegocio("Registro não encontrado ou sem permissão.");
}

/** Quem pode aprovar/recusar documentos: gestor sempre; correspondente nos pré-cadastros. */
export const podeAvaliarDocumentos = (ctx: Contexto, entidade: EntidadeDoc) =>
  ctx.perfil === "GESTOR" || (ctx.perfil === "CORRESPONDENTE" && (entidade === "PreCadastro" || entidade === "Repasse"));

export async function listarDocumentos(ctx: Contexto, entidade: EntidadeDoc, entidadeId: string) {
  await exigirAcessoEntidade(ctx, entidade, entidadeId);
  return prisma.documento.findMany({
    where: { empresaId: ctx.empresaId, entidade, entidadeId, excluidoEm: null },
    include: { enviadoPor: { select: { nome: true } } },
    orderBy: { criadoEm: "desc" },
  });
}

export async function listarDocumentosExcluidos(ctx: Contexto, entidade: EntidadeDoc, entidadeId: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente o Gestor ou Super-Admin pode acessar a lixeira de documentos.");
  }
  await exigirAcessoEntidade(ctx, entidade, entidadeId);
  return prisma.documento.findMany({
    where: { empresaId: ctx.empresaId, entidade, entidadeId, excluidoEm: { not: null } },
    include: { enviadoPor: { select: { nome: true } } },
    orderBy: { excluidoEm: "desc" },
  });
}

/** Bloqueia alterações de documentos pelo Corretor quando a pasta/card está em etapa protegida (Q.V, Restrição, Reprovado, Condicionado, Aprovado). */
async function exigirDocumentosEditaveisPorCorretor(ctx: Contexto, entidade: EntidadeDoc, entidadeId: string) {
  if (ctx.perfil !== "CORRETOR" || ctx.superAdmin) return;
  if (entidade !== "PreCadastro") return;
  const pc = await prisma.preCadastro.findFirst({
    where: { id: entidadeId, empresaId: ctx.empresaId },
    select: { situacao: { select: { nome: true, finaliza: true, cancela: true } } },
  });
  if (pc && ehEtapaBloqueadaParaCorretor(pc.situacao, { incluirFinalizaCancela: true })) {
    throw new ErroNegocio(mensagemBloqueioCorretor(pc.situacao.nome, "mexer"));
  }
}

export async function enviarDocumento(
  ctx: Contexto,
  entidade: EntidadeDoc,
  entidadeId: string,
  tipo: string,
  arquivo: File,
  categoriaInformada?: string,
) {
  await exigirAcessoEntidade(ctx, entidade, entidadeId);
  await exigirDocumentosEditaveisPorCorretor(ctx, entidade, entidadeId);
  if (!tipo.trim()) throw new ErroNegocio("Escolha o tipo do documento.");
  if (!arquivo || arquivo.size === 0) throw new ErroNegocio("Escolha um arquivo.");
  if (arquivo.size > TAMANHO_MAXIMO) throw new ErroNegocio("Arquivo maior que 3,5 MB. Reduza a foto ou envie em PDF.");
  if (arquivo.type && !TIPOS_ACEITOS.includes(arquivo.type)) throw new ErroNegocio("Formato não aceito. Envie PDF, JPG, PNG ou WEBP.");

  const categoriaPessoa: CategoriaDocumento =
    categoriaInformada === "PF" || categoriaInformada === "PJ" || categoriaInformada === "PROCESSO"
      ? categoriaInformada
      : inferirCategoriaDocumento(tipo);

  const tipoLimpo = tipo.trim();
  const aprovadoAutomatico =
    (tipoLimpo === TIPO_COMPROVANTE_APROVACAO ||
      tipoLimpo === TIPO_COMPROVANTE_CONDICIONADO ||
      tipoLimpo === TIPO_COMPROVANTE_RESTRICAO) &&
    podeAvaliarDocumentos(ctx, entidade);

  const conteudoBuf = await arquivo.arrayBuffer();
  const assinatura = validarMagicBytesDocumento(conteudoBuf, arquivo.type);
  if (!assinatura.ok) throw new ErroNegocio(assinatura.erro);

  const chave = `${ctx.empresaId}/${entidade}/${entidadeId}/${randomUUID()}-${nomeSeguro(arquivo.name)}`;
  const ref = await salvarArquivo(chave, conteudoBuf, assinatura.mimeDetectado);
  return prisma.$transaction(async (tx) => {
    const d = await tx.documento.create({
      data: {
        empresaId: ctx.empresaId,
        entidade,
        entidadeId,
        categoriaPessoa,
        tipo: tipo.trim(),
        nomeArquivo: arquivo.name.slice(0, 200),
        url: ref,
        tamanho: arquivo.size,
        mimeType: assinatura.mimeDetectado,
        status: aprovadoAutomatico ? "OK" : "PENDENTE",
        enviadoPorId: ctx.usuarioId,
      },
    });
    await registrarHistorico(tx, ctx, entidade, entidadeId, "documento enviado", null, `[${categoriaPessoa}] ${d.tipo}: ${d.nomeArquivo}`);
    return d;
  });
}

export async function avaliarDocumento(ctx: Contexto, id: string, status: StatusDocumento, motivo?: string) {
  await exigirPermissaoGrupo(ctx, "documentos.validar");
  const d = await prisma.documento.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!d) throw new ErroNegocio("Documento não encontrado.");
  await exigirAcessoEntidade(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  if (!podeAvaliarDocumentos(ctx, d.entidade as EntidadeDoc)) throw new ErroNegocio("Seu perfil não avalia documentos aqui.");
  if (status === "RECUSADO" && (motivo ?? "").trim().length < 3) throw new ErroNegocio("Informe o motivo da recusa.");
  await prisma.$transaction(async (tx) => {
    await tx.documento.update({ where: { id }, data: { status, motivoRecusa: status === "RECUSADO" ? motivo!.trim() : null } });
    await registrarHistorico(tx, ctx, d.entidade, d.entidadeId, `documento ${d.tipo}`, d.status, status + (status === "RECUSADO" ? ` (${motivo})` : ""));
  });
}

export async function renomearDocumento(
  ctx: Contexto,
  id: string,
  novoTipo: string,
  novoNomeArquivo?: string,
  novaCategoria?: string,
) {
  const d = await prisma.documento.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!d) throw new ErroNegocio("Documento não encontrado.");
  await exigirAcessoEntidade(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  await exigirDocumentosEditaveisPorCorretor(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  const podeEditar =
    d.enviadoPorId === ctx.usuarioId ||
    ctx.perfil === "GESTOR" ||
    ctx.perfil === "COORDENADOR" ||
    ctx.perfil === "CORRESPONDENTE" ||
    Boolean(ctx.superAdmin);
  if (!podeEditar) throw new ErroNegocio("Seu perfil não tem permissão para renomear este documento.");

  const tipoLimpo = novoTipo.trim().slice(0, 120);
  if (tipoLimpo.length < 2) throw new ErroNegocio("Informe um nome/tipo com pelo menos 2 caracteres.");

  const categoriaFinal: CategoriaDocumento =
    novaCategoria === "PF" || novaCategoria === "PJ" || novaCategoria === "PROCESSO"
      ? novaCategoria
      : inferirCategoriaDocumento(tipoLimpo);

  let nomeArquivoFinal = d.nomeArquivo;
  if (typeof novoNomeArquivo === "string" && novoNomeArquivo.trim().length > 0) {
    const extOriginal = d.nomeArquivo.match(/(\.[a-z0-9]{1,8})$/i)?.[1] ?? "";
    const digitado = novoNomeArquivo.trim().slice(0, 190);
    const temExt = /\.[a-z0-9]{1,8}$/i.test(digitado);
    nomeArquivoFinal = temExt || !extOriginal ? digitado : `${digitado}${extOriginal}`;
  }

  await prisma.$transaction(async (tx) => {
    await tx.documento.update({
      where: { id },
      data: { tipo: tipoLimpo, nomeArquivo: nomeArquivoFinal, categoriaPessoa: categoriaFinal },
    });
    await registrarHistorico(
      tx,
      ctx,
      d.entidade,
      d.entidadeId,
      "documento renomeado",
      `[${d.categoriaPessoa}] ${d.tipo}: ${d.nomeArquivo}`,
      `[${categoriaFinal}] ${tipoLimpo}: ${nomeArquivoFinal}`,
    );
  });
  return { tipo: tipoLimpo, nomeArquivo: nomeArquivoFinal, categoriaPessoa: categoriaFinal };
}

export async function excluirDocumento(ctx: Contexto, id: string) {
  const d = await prisma.documento.findFirst({ where: { id, empresaId: ctx.empresaId, excluidoEm: null } });
  if (!d) throw new ErroNegocio("Documento não encontrado.");
  await exigirAcessoEntidade(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  await exigirDocumentosEditaveisPorCorretor(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  const podeGerirDoc =
    ctx.perfil === "GESTOR" ||
    Boolean(ctx.superAdmin) ||
    (ctx.perfil === "CORRESPONDENTE" && (d.entidade === "PreCadastro" || d.entidade === "Repasse"));
  if (d.status === "OK" && !podeGerirDoc) {
    throw new ErroNegocio("Documento já aprovado: só o gestor ou correspondente pode excluir.");
  }
  if (d.enviadoPorId !== ctx.usuarioId && !podeGerirDoc) {
    throw new ErroNegocio("Só quem enviou (ou o gestor/correspondente) pode excluir.");
  }
  await prisma.$transaction(async (tx) => {
    const autor = await tx.usuario.findUnique({ where: { id: ctx.usuarioId }, select: { nome: true } });
    await tx.documento.update({
      where: { id },
      data: { excluidoEm: new Date(), excluidoPorId: ctx.usuarioId, excluidoPorNome: autor?.nome ?? null },
    });
    await registrarHistorico(tx, ctx, d.entidade, d.entidadeId, "documento movido para lixeira", `${d.tipo}: ${d.nomeArquivo}`, null);
  });
}

export async function restaurarDocumento(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente o Gestor ou Super-Admin pode restaurar documentos da lixeira.");
  }
  const d = await prisma.documento.findFirst({ where: { id, empresaId: ctx.empresaId, excluidoEm: { not: null } } });
  if (!d) throw new ErroNegocio("Documento não encontrado na lixeira.");
  await exigirAcessoEntidade(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  return prisma.$transaction(async (tx) => {
    const restaurado = await tx.documento.update({
      where: { id },
      data: { excluidoEm: null, excluidoPorId: null, excluidoPorNome: null },
      include: { enviadoPor: { select: { nome: true } } },
    });
    await registrarHistorico(tx, ctx, d.entidade, d.entidadeId, "documento restaurado", null, `${d.tipo}: ${d.nomeArquivo}`);
    return restaurado;
  });
}

export async function excluirDocumentoDefinitivo(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente o Gestor ou Super-Admin pode excluir definitivamente da lixeira.");
  }
  const d = await prisma.documento.findFirst({ where: { id, empresaId: ctx.empresaId, excluidoEm: { not: null } } });
  if (!d) throw new ErroNegocio("Documento não encontrado na lixeira.");
  await exigirAcessoEntidade(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  await prisma.$transaction(async (tx) => {
    await tx.documento.delete({ where: { id } });
    await registrarHistorico(tx, ctx, d.entidade, d.entidadeId, "documento excluído definitivamente", `${d.tipo}: ${d.nomeArquivo}`, null);
  });
  await apagarArquivo(d.url);
}

/** Documento para download, se o perfil enxerga o registro dono. */
export async function documentoParaDownload(ctx: Contexto, id: string) {
  const d = await prisma.documento.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!d) return null;
  if (d.excluidoEm && ctx.perfil !== "GESTOR" && !ctx.superAdmin) return null;
  await exigirAcessoEntidade(ctx, d.entidade as EntidadeDoc, d.entidadeId);
  return d;
}

/** Checklist: documentos exigidos por situação do processo + checklist inteligente por perfil do cliente (CLT/Autônomo/Casado/PJ). */
export async function checklistDocumentos(ctx: Contexto, entidade: "PreCadastro" | "Reserva" | "Repasse", entidadeId: string) {
  const processo = entidade === "PreCadastro" ? "PRECADASTRO" : entidade === "Repasse" ? "REPASSE" : "RESERVA";
  const [situacoes, docs, pcPessoa] = await Promise.all([
    prisma.workflowSituacao.findMany({ where: { empresaId: ctx.empresaId, processo, ativa: true }, orderBy: { ordem: "asc" }, select: { nome: true, documentosObrigatorios: true } }),
    prisma.documento.findMany({ where: { empresaId: ctx.empresaId, entidade, entidadeId, excluidoEm: null }, select: { tipo: true, status: true } }),
    entidade === "PreCadastro"
      ? prisma.preCadastro.findFirst({
          where: { id: entidadeId, empresaId: ctx.empresaId },
          select: {
            pessoa: {
              select: {
                tipoPessoa: true,
                estadoCivil: true,
                regimeTrabalho: true,
                tem3AnosCarteira: true,
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);

  const itens: { tipo: string; exigidoEm: string; status: "FALTA" | StatusDocumento }[] = [];
  const adicionarItem = (tipo: string, exigidoEm: string) => {
    if (itens.some((i) => documentoCorrespondeItem(i.tipo, tipo))) return;
    const enviados = docs.filter((d) => documentoCorrespondeItem(d.tipo, tipo));
    const status = enviados.some((d) => d.status === "OK")
      ? "OK"
      : enviados.some((d) => d.status === "PENDENTE")
        ? "PENDENTE"
        : enviados.length
          ? "RECUSADO"
          : "FALTA";
    itens.push({ tipo, exigidoEm, status });
  };

  for (const s of situacoes) {
    for (const tipo of s.documentosObrigatorios) {
      adicionarItem(tipo, s.nome);
    }
  }

  if (pcPessoa?.pessoa) {
    const template = checklistInteligentePorPerfil(pcPessoa.pessoa);
    for (const docTipo of template.documentos) {
      adicionarItem(docTipo, template.rotuloPerfil);
    }
  }

  return itens;
}
