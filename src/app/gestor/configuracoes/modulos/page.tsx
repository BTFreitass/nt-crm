import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizarModulosPorPerfil } from "@/lib/modulos";
import { GerenciadorModulos } from "./GerenciadorModulos";

export const metadata: Metadata = { title: "Módulos e ferramentas" };

export default async function ModulosConfigPage() {
  const ctx = await exigirContexto("GESTOR");
  const empresa = await prisma.empresa.findUnique({
    where: { id: ctx.empresaId },
    select: { nome: true, modulosDesativados: true, modulosDesativadosPorPerfil: true },
  });

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Módulos e ferramentas</h1>
        <p className="text-sm text-muted-foreground">
          Habilite ou desabilite funções da barra superior <strong>globalmente</strong> ou <strong>por perfil</strong> ({empresa?.nome ?? "sua imobiliária"}) para deixar o sistema mais limpo e intuitivo. Os dados não são apagados ao ocultar um módulo.
        </p>
      </div>
      <GerenciadorModulos
        iniciaisDesativados={empresa?.modulosDesativados ?? []}
        iniciaisPorPerfil={normalizarModulosPorPerfil(empresa?.modulosDesativadosPorPerfil)}
      />
    </div>
  );
}
