"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { parseValorMonetario } from "@/lib/numero";
import { salvarMetaComercial } from "@/modules/metas/metas.service";

export async function salvarMetaAction(formData: FormData, perfil: "GESTOR" | "COORDENADOR" = "GESTOR") {
  const perfilSeguro: "GESTOR" | "COORDENADOR" = perfil === "COORDENADOR" ? "COORDENADOR" : "GESTOR";
  const ctx = await exigirContexto(perfilSeguro);
  const corretorIdRaw = String(formData.get("corretorId") ?? "").trim();
  const metaVgvRaw = String(formData.get("metaVgv") ?? "").trim();
  const metaVgv = metaVgvRaw === "" ? 0 : parseValorMonetario(metaVgvRaw);
  if (!Number.isFinite(metaVgv)) {
    return { ok: false as const, erro: "Meta de VGV inválida. Use formato 1.500,50 ou 1500.50." };
  }
  const res = await salvarMetaComercial(ctx, {
    competencia: String(formData.get("competencia") ?? ""),
    corretorId: corretorIdRaw === "" || corretorIdRaw === "__EMPRESA__" ? null : corretorIdRaw,
    metaVgv,
    metaVendas: Number(formData.get("metaVendas") ?? "0"),
    metaPastas: Number(formData.get("metaPastas") ?? "0"),
  });
  if (res.ok) {
    revalidatePath("/gestor/metas");
    revalidatePath("/coordenador/metas");
  }
  return res;
}
