"use server";

import { revalidatePath } from "next/cache";
import { registrarDocumentoPublico } from "@/modules/documentos/envio-publico.service";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { executar, ErroNegocio, type Resultado } from "@/lib/result";

/** Envio de documento pelo cliente (link público): o arquivo vai no FormData e é salvo pelo servidor. */
export async function enviarDocumentoPublicoAction(token: string, fd: FormData): Promise<Resultado<undefined>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "upload_publico",
      rota: "/enviar-documentos",
      limite: 25,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    const arquivo = fd.get("arquivo");
    const res = await registrarDocumentoPublico(token, {
      tipo: String(fd.get("tipo") ?? ""),
      categoriaPessoa: String(fd.get("categoriaPessoa") ?? ""),
      arquivo: arquivo instanceof File ? arquivo : null,
    });
    if (!res.ok) throw new ErroNegocio(res.erro);
    revalidatePath(`/enviar-documentos/${token}`);
    return undefined;
  });
}
