"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { executar, type Resultado } from "@/lib/result";
import {
  capturarLeadCartaoBio,
  salvarMeuCartaoBio,
} from "@/modules/cartao-bio/cartao-bio.service";
import type { LinkBioItem } from "@/modules/cartao-bio/temas-bio";

export async function salvarMeuCartaoBioAction(
  perfil: Perfil,
  dados: {
    slug: string;
    nome: string;
    subtitulo?: string | null;
    creci?: string | null;
    bio?: string | null;
    avatarDataUrl?: string | null;
    whatsapp?: string | null;
    instagram?: string | null;
    email?: string | null;
    tema: string;
    estiloBotao: string;
    formatoBotao: string;
    links: LinkBioItem[];
    mostrarFormularioLead: boolean;
    mostrarVitrine: boolean;
    ativo: boolean;
  },
): Promise<Resultado<{ slug: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const res = await salvarMeuCartaoBio(ctx, dados);
    revalidatePath(`/c/${res.slug}`);
    revalidatePath("/corretor/meu-cartao");
    revalidatePath("/gestor/meu-cartao");
    return res;
  });
}

export async function capturarLeadCartaoBioAction(
  slug: string,
  dados: { nome: string; telefone: string; renda?: string; interesse?: string },
): Promise<Resultado<{ ok: boolean }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "cartao_bio_lead",
      rota: "/c",
      limite: 10,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    return capturarLeadCartaoBio(slug, dados);
  });
}
