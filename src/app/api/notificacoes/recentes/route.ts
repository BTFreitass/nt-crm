import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Endpoint leve para polling em tempo real de novas notificações (pop-up). */
export async function GET() {
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return NextResponse.json({ naoLidas: 0, recentes: [] }, { status: 401 });

  const [naoLidas, recentes] = await Promise.all([
    prisma.notificacao.count({
      where: { empresaId: u.empresaId, usuarioId: u.id, lida: false },
    }),
    prisma.notificacao.findMany({
      where: { empresaId: u.empresaId, usuarioId: u.id, lida: false },
      orderBy: { criadoEm: "desc" },
      take: 5,
      select: { id: true, titulo: true, texto: true, link: true, lida: true, criadoEm: true },
    }),
  ]);

  return NextResponse.json(
    {
      naoLidas,
      recentes: recentes.map((n) => ({
        ...n,
        criadoEm: n.criadoEm.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
