import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listarGruposConsorcio } from "@/modules/consorcios/consorcio-pro.service";
import { GerenciadorGruposConsorcio } from "@/components/consorcios/GerenciadorGruposConsorcio";
import { GerenciadorCartasContempladas } from "@/components/consorcios/GerenciadorCartasContempladas";

export const metadata: Metadata = { title: "Administradoras & Grupos · Consórcio" };

export default async function ConsorcioGruposPage() {
  const ctx = await exigirContexto("CONSORCIO");
  const [grupos, empresa, cartas] = await Promise.all([
    listarGruposConsorcio(ctx),
    prisma.empresa.findUnique({ where: { id: ctx.empresaId }, select: { slug: true } }),
    prisma.cartaContempladaVitrine.findMany({
      where: { empresaId: ctx.empresaId, status: "DISPONIVEL" },
      orderBy: { criadoEm: "desc" },
    }),
  ]);
  return (
    <div className="grid gap-6">
      <GerenciadorGruposConsorcio perfil="CONSORCIO" base="/consorcio" grupos={grupos} />
      <GerenciadorCartasContempladas
        perfil="CONSORCIO"
        empresaSlug={empresa?.slug ?? ""}
        cartas={cartas.map((c) => ({
          id: c.id,
          administradora: c.administradora,
          tipoBem: c.tipoBem,
          valorCredito: Number(c.valorCredito),
          valorEntrada: Number(c.valorEntrada),
          parcelasRestantes: c.parcelasRestantes,
          valorParcela: Number(c.valorParcela),
          observacoes: c.observacoes,
        }))}
      />
    </div>
  );
}
