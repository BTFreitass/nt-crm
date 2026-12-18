"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { salvarMetaComercial } from "@/modules/metas/metas.service";

export async function salvarMetaAction(formData: FormData, perfil: "GESTOR" | "COORDENADOR" = "GESTOR") {
  const ctx = await exigirContexto(perfil);
  const corretorIdRaw = String(formData.get("corretorId") ?? "").trim();
  const res = await salvarMetaComercial(ctx, {
    competencia: String(formData.get("competencia") ?? ""),
    corretorId: corretorIdRaw === "" || corretorIdRaw === "__EMPRESA__" ? null : corretorIdRaw,
    metaVgv: Number(String(formData.get("metaVgv") ?? "0").replace(/\./g, "").replace(",", ".")),
    metaVendas: Number(formData.get("metaVendas") ?? "0"),
    metaPastas: Number(formData.get("metaPastas") ?? "0"),
  });
  if (res.ok) {
    revalidatePath("/gestor/metas");
    revalidatePath("/coordenador/metas");
  }
  return res;
}
