"use server";

import { revalidatePath } from "next/cache";
import type { Perfil, StatusDocumento } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import {
  avaliarDocumento,
  enviarDocumento,
  excluirDocumento,
  excluirDocumentoDefinitivo,
  listarDocumentosExcluidos,
  renomearDocumento,
  restaurarDocumento,
  type EntidadeDoc,
} from "@/modules/documentos/documentos.service";
import { gerarLinkEnvioDocumentos } from "@/modules/documentos/envio-publico.service";

export async function enviarDocumentoAction(perfil: Perfil, entidade: EntidadeDoc, entidadeId: string, fd: FormData): Promise<Resultado<undefined>> {
  return executar(async () => {
    const arquivo = fd.get("arquivo");
    if (!(arquivo instanceof File)) throw new Error("Arquivo inválido");
    await enviarDocumento(
      await exigirContexto(perfil),
      entidade,
      entidadeId,
      String(fd.get("tipo") ?? ""),
      arquivo,
      String(fd.get("categoriaPessoa") ?? ""),
    );
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function avaliarDocumentoAction(perfil: Perfil, id: string, status: StatusDocumento, motivo?: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await avaliarDocumento(await exigirContexto(perfil), id, status, motivo);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function renomearDocumentoAction(
  perfil: Perfil,
  id: string,
  tipo: string,
  nomeArquivo?: string,
  categoriaPessoa?: string,
): Promise<Resultado<{ tipo: string; nomeArquivo: string; categoriaPessoa: string }>> {
  return executar(async () => {
    const res = await renomearDocumento(await exigirContexto(perfil), id, tipo, nomeArquivo, categoriaPessoa);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return res;
  });
}

export async function excluirDocumentoAction(perfil: Perfil, id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await excluirDocumento(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function listarLixeiraDocumentosAction(perfil: Perfil, entidade: EntidadeDoc, entidadeId: string) {
  return executar(async () => {
    const itens = await listarDocumentosExcluidos(await exigirContexto(perfil), entidade, entidadeId);
    return itens.map((d) => ({
      id: d.id,
      tipo: d.tipo,
      categoriaPessoa: d.categoriaPessoa,
      nomeArquivo: d.nomeArquivo,
      status: d.status,
      motivoRecusa: d.motivoRecusa,
      enviadoPor: d.enviadoPor.nome,
      enviadoPorId: d.enviadoPorId,
      criadoEm: d.criadoEm.toISOString(),
      tamanho: d.tamanho,
      excluidoEm: d.excluidoEm?.toISOString() ?? null,
      excluidoPorNome: d.excluidoPorNome ?? null,
    }));
  });
}

export async function restaurarDocumentoAction(perfil: Perfil, id: string) {
  return executar(async () => {
    const d = await restaurarDocumento(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return {
      id: d.id,
      tipo: d.tipo,
      categoriaPessoa: d.categoriaPessoa,
      nomeArquivo: d.nomeArquivo,
      status: d.status,
      motivoRecusa: d.motivoRecusa,
      enviadoPor: d.enviadoPor.nome,
      enviadoPorId: d.enviadoPorId,
      criadoEm: d.criadoEm.toISOString(),
      tamanho: d.tamanho,
    };
  });
}

export async function excluirDocumentoDefinitivoAction(perfil: Perfil, id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await excluirDocumentoDefinitivo(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function gerarLinkDocumentosAction(perfil: Perfil, preCadastroId: string) {
  const ctx = await exigirContexto(perfil);
  return gerarLinkEnvioDocumentos(ctx, preCadastroId);
}
