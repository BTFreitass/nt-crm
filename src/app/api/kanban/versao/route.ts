import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ENTIDADES_RELACIONADAS: Record<string, string[]> = {
  Lead: ["Lead", "WorkflowSituacao"],
  PreCadastro: ["PreCadastro", "Documento", "WorkflowSituacao"],
  Reserva: ["Reserva", "WorkflowSituacao"],
  Repasse: ["Repasse", "Documento", "WorkflowSituacao"],
  Comissao: ["Comissao", "WorkflowSituacao"],
};

/**
 * Etapa 9.2: Endpoint ultraleve de verificação de versão do Kanban.
 * Considera APENAS o histórico e a contagem/atualização das entidades que afetam o quadro solicitado,
 * evitando que mudanças em outros módulos disparem recargas desnecessárias.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.empresaId) {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const entidade = searchParams.get("entidade") ?? "Lead";
  const entidadesFiltro = ENTIDADES_RELACIONADAS[entidade];
  if (!entidadesFiltro) {
    return NextResponse.json({ erro: "Entidade inválida" }, { status: 400 });
  }

  const empresaId = session.user.empresaId;
  const [ultimoHist, agg] = await Promise.all([
    prisma.historico.findFirst({
      where: { empresaId, entidade: { in: entidadesFiltro } },
      orderBy: { criadoEm: "desc" },
      select: { id: true },
    }),
    entidade === "Lead"
      ? prisma.lead.aggregate({ where: { empresaId }, _count: { _all: true }, _max: { atualizadoEm: true } })
      : entidade === "PreCadastro"
        ? prisma.preCadastro.aggregate({ where: { empresaId }, _count: { _all: true }, _max: { atualizadoEm: true } })
        : entidade === "Reserva"
          ? prisma.reserva.aggregate({ where: { empresaId }, _count: { _all: true }, _max: { atualizadoEm: true } })
          : entidade === "Repasse"
            ? prisma.repasse.aggregate({ where: { empresaId }, _count: { _all: true }, _max: { atualizadoEm: true } })
            : prisma.comissao.aggregate({ where: { empresaId }, _count: { _all: true }, _max: { atualizadoEm: true } }),
  ]);

  const maxTs = agg._max.atualizadoEm ? agg._max.atualizadoEm.getTime() : 0;
  const versao = `${ultimoHist?.id ?? "0"}:${agg._count._all}:${maxTs}`;
  return NextResponse.json({ versao }, { headers: { "Cache-Control": "no-store" } });
}
