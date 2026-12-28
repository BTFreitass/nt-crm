import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { protegerApiPorIp } from "@/lib/protecao-ip";

/** Item 30: Registra tempo (segundos) que o cliente passou em cada slide da proposta pública de Consórcio. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const bloqueio = await protegerApiPorIp(req, {
    escopo: "simulacao_slide",
    rota: "/api/simulacao/slide",
    limite: 60,
    janelaMs: 60_000,
    strikesParaBloqueio: 4,
    bloqueioMs: 10 * 60_000,
  });
  if (bloqueio) return bloqueio;
  const { token } = await params;
  const body = (await req.json().catch(() => null)) as { slide?: string; segundos?: number } | null;
  if (!body?.slide || typeof body.segundos !== "number" || body.segundos <= 0) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const sim = await prisma.simulacaoConsorcio.findUnique({
    where: { tokenPublico: token },
    select: { id: true, tempoPorSlide: true },
  });
  if (!sim) return NextResponse.json({ ok: false }, { status: 404 });

  const atual =
    sim.tempoPorSlide && typeof sim.tempoPorSlide === "object" && !Array.isArray(sim.tempoPorSlide)
      ? ({ ...(sim.tempoPorSlide as Record<string, number>) } as Record<string, number>)
      : {};
  const chave = body.slide.slice(0, 60);
  const inc = Math.min(600, Math.max(1, Math.round(body.segundos)));
  atual[chave] = (Number(atual[chave]) || 0) + inc;

  await prisma.simulacaoConsorcio.update({
    where: { id: sim.id },
    data: { tempoPorSlide: atual as unknown as Prisma.InputJsonValue },
  });
  return NextResponse.json({ ok: true });
}
