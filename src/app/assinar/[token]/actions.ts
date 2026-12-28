"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { concluirAssinaturaPublica } from "@/modules/assinatura/assinatura.service";

export async function assinarDocumentoAction(
  token: string,
  dados: { cpfConfirmado: string; assinaturaImagem: string },
) {
  try {
    await exigirLimiteIpAction({
      escopo: "assinar_doc",
      rota: "/assinar",
      limite: 15,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
  } catch (e) {
    return { ok: false as const, erro: e instanceof Error ? e.message : "Muitas requisições." };
  }
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconhecido";
  const userAgent = h.get("user-agent") || "desconhecido";
  const res = await concluirAssinaturaPublica(token, { ...dados, ip, userAgent });
  if (res.ok) revalidatePath(`/assinar/${token}`);
  return res;
}
