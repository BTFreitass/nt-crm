"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { criarPedidoAssinatura, revogarPedidoAssinatura } from "@/modules/assinatura/assinatura.service";

export async function criarPedidoAssinaturaAction(formData: FormData) {
  const ctx = await exigirContexto("GESTOR");
  const res = await criarPedidoAssinatura(ctx, {
    titulo: String(formData.get("titulo") ?? ""),
    conteudoTexto: String(formData.get("conteudoTexto") ?? ""),
    signatarioNome: String(formData.get("signatarioNome") ?? ""),
    signatarioEmail: String(formData.get("signatarioEmail") ?? ""),
    signatarioCpf: String(formData.get("signatarioCpf") ?? ""),
  });
  if (res.ok) revalidatePath("/gestor/assinaturas");
  return res;
}

export async function revogarPedidoAssinaturaAction(id: string) {
  const ctx = await exigirContexto("GESTOR");
  const res = await revogarPedidoAssinatura(ctx, id);
  if (res.ok) revalidatePath("/gestor/assinaturas");
  return res;
}
