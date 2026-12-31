import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { escopoPreCadastro, type Contexto } from "@/lib/scope";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { PAINEIS } from "@/lib/paineis";
import { apagarArquivo, nomeSeguro, salvarArquivo, TAMANHO_MAXIMO, TIPOS_ACEITOS } from "@/lib/storage";
import { validarMagicBytesDocumento } from "@/lib/magic-bytes";
import { DOCUMENTOS_PF, DOCUMENTOS_PJ, inferirCategoriaDocumento, type CategoriaDocumento } from "./catalogo-pf-pj";

export const CHECKLIST_CREDITO = DOCUMENTOS_PF;
export const CHECKLIST_CREDITO_PJ = DOCUMENTOS_PJ;

export async function gerarLinkEnvioDocumentos(ctx: Contexto, preCadastroId: string) {
  const pre = await prisma.preCadastro.findFirst({
    where: { AND: [escopoPreCadastro(ctx), { id: preCadastroId }] },
    select: { id: true },
  });
  if (!pre) return { ok: false as const, erro: "Pré-cadastro não encontrado." };

  const existente = await prisma.envioDocumentoToken.findFirst({
    where: {
      empresaId: ctx.empresaId,
      preCadastroId,
      ativo: true,
      expiraEm: { gt: new Date() },
    },
    select: { token: true },
  });
  if (existente) return { ok: true as const, token: existente.token };

  const token = randomBytes(16).toString("hex");
  const expiraEm = new Date(Date.now() + 15 * 86_400_000); // 15 dias
  await prisma.envioDocumentoToken.create({
    data: { empresaId: ctx.empresaId, preCadastroId, token, expiraEm },
  });
  return { ok: true as const, token };
}

export async function obterEnvioPorToken(token: string) {
  const reg = await prisma.envioDocumentoToken.findUnique({
    where: { token },
    include: { empresa: { select: { nome: true, slug: true, logoUrl: true, corPrimaria: true } } },
  });
  if (!reg || !reg.ativo || reg.expiraEm < new Date()) return null;

  const [pre, docs] = await Promise.all([
    prisma.preCadastro.findUnique({
      where: { id: reg.preCadastroId },
      select: {
        id: true,
        corretorId: true,
        pessoa: { select: { nome: true, tipoPessoa: true } },
        empreendimento: { select: { nome: true } },
      },
    }),
    prisma.documento.findMany({
      where: { empresaId: reg.empresaId, entidade: "PreCadastro", entidadeId: reg.preCadastroId, excluidoEm: null },
      select: { id: true, tipo: true, categoriaPessoa: true, nomeArquivo: true, status: true, criadoEm: true },
      orderBy: { criadoEm: "desc" },
    }),
  ]);
  if (!pre) return null;

  return { token: reg.token, empresa: reg.empresa, preCadastro: pre, documentos: docs };
}

/** Limite de arquivos por pré-cadastro enviados pelo link público (evita abuso do armazenamento). */
export const MAXIMO_DOCUMENTOS_POR_LINK = 60;

/**
 * Recebe o arquivo enviado pelo cliente no link público e grava no armazenamento (Supabase Storage
 * em produção), igual ao envio feito pela equipe. O servidor nunca aceita URL vinda do navegador.
 */
export async function registrarDocumentoPublico(
  token: string,
  dados: { tipo: string; categoriaPessoa?: string; arquivo: File | null },
) {
  const info = await obterEnvioPorToken(token);
  if (!info) return { ok: false as const, erro: "Link inválido ou expirado." };
  const tipo = (dados.tipo ?? "").trim().slice(0, 120);
  const arquivo = dados.arquivo;
  if (!tipo || !arquivo || arquivo.size === 0) {
    return { ok: false as const, erro: "Selecione o tipo e o arquivo para enviar." };
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return { ok: false as const, erro: "Arquivo maior que 3,5 MB. Tire uma foto com menos resolução ou envie em PDF." };
  }
  if (!TIPOS_ACEITOS.includes(arquivo.type)) {
    return { ok: false as const, erro: "Formato não aceito. Envie PDF, JPG, PNG, WEBP ou HEIC." };
  }
  if (info.documentos.length >= MAXIMO_DOCUMENTOS_POR_LINK) {
    return { ok: false as const, erro: "Limite de arquivos deste link atingido. Fale com seu corretor." };
  }

  const categoriaPessoa: CategoriaDocumento =
    dados.categoriaPessoa === "PF" || dados.categoriaPessoa === "PJ" || dados.categoriaPessoa === "PROCESSO"
      ? dados.categoriaPessoa
      : inferirCategoriaDocumento(tipo);

  const conteudoBuf = await arquivo.arrayBuffer();
  const assinatura = validarMagicBytesDocumento(conteudoBuf, arquivo.type);
  if (!assinatura.ok) return { ok: false as const, erro: assinatura.erro };

  const tokReg = await prisma.envioDocumentoToken.findUniqueOrThrow({ where: { token }, select: { empresaId: true } });
  const chave = `${tokReg.empresaId}/PreCadastro/${info.preCadastro.id}/${randomUUID()}-${nomeSeguro(arquivo.name)}`;
  const ref = await salvarArquivo(chave, conteudoBuf, assinatura.mimeDetectado);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.documento.create({
        data: {
          empresaId: tokReg.empresaId,
          entidade: "PreCadastro",
          entidadeId: info.preCadastro.id,
          categoriaPessoa,
          tipo,
          nomeArquivo: arquivo.name.slice(0, 180),
          url: ref,
          mimeType: assinatura.mimeDetectado,
          tamanho: arquivo.size,
          enviadoPorId: info.preCadastro.corretorId,
        },
      });
      await notificar(tx, {
        empresaId: tokReg.empresaId,
        usuarioId: info.preCadastro.corretorId,
        titulo: `Cliente enviou documento: ${tipo}`,
        texto: `${info.preCadastro.pessoa.nome} enviou "${arquivo.name.slice(0, 80)}" pelo link de documentos.`,
        link: `${PAINEIS.CORRETOR.rota}/pre-cadastros/${info.preCadastro.id}`,
      });
      await notificarLideranca(tx, {
        empresaId: tokReg.empresaId,
        excluirIds: [info.preCadastro.corretorId],
        titulo: `Documento enviado pelo cliente`,
        texto: `${info.preCadastro.pessoa.nome} enviou ${tipo} (${info.preCadastro.empreendimento.nome}).`,
        linkGestor: `${PAINEIS.GESTOR.rota}/pre-cadastros/${info.preCadastro.id}`,
        linkCoordenador: `${PAINEIS.COORDENADOR.rota}/pre-cadastros/${info.preCadastro.id}`,
      });
    });
  } catch (e) {
    await apagarArquivo(ref).catch(() => undefined);
    throw e;
  }

  return { ok: true as const };
}
