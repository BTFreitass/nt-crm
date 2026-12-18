import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ENTIDADES = new Set(["Lead", "PreCadastro", "Reserva", "Repasse", "Comissao"]);

/**
 * Endpoint ultraleve de verificação de versão do Kanban (usado para atualização em tempo real).
 * Retorna uma assinatura curta baseada no último evento de histórico e contagem da entidade na empresa.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.empresaId) {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const entidade = searchParams.get("entidade") ?? "Lead";
  if (!ENTIDADES.has(entidade)) {
    return NextResponse.json({ erro: "Entidade inválida" }, { status: 400 });
  }

  const empresaId = session.user.empresaId;
  const [ultimoHist, total] = await Promise.all([
    prisma.historico.findFirst({
      where: { empresaId },
      orderBy: { criadoEm: "desc" },
      select: { id: true },
    }),
    entidade === "Lead"
      ? prisma.lead.count({ where: { empresaId } })
      : entidade === "PreCadastro"
        ? prisma.preCadastro.count({ where: { empresaId } })
        : entidade === "Reserva"
          ? prisma.reserva.count({ where: { empresaId } })
          : entidade === "Repasse"
            ? prisma.repasse.count({ where: { empresaId } })
            : prisma.comissao.count({ where: { empresaId } }),
  ]);

  const versao = `${ultimoHist?.id ?? "0"}:${total}`;
  return NextResponse.json({ versao }, { headers: { "Cache-Control": "no-store" } });
}
