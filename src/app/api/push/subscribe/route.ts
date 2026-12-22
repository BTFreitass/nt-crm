import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const subSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(5),
  }),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = subSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ erro: "Assinatura push inválida." }, { status: 400 });

  await prisma.pushSubscription.upsert({
    where: { endpoint: parsed.data.endpoint },
    create: {
      empresaId: u.empresaId,
      usuarioId: u.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent: req.headers.get("user-agent")?.slice(0, 200) ?? null,
    },
    update: {
      empresaId: u.empresaId,
      usuarioId: u.id,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { endpoint?: string } | null;
  if (body?.endpoint) {
    await prisma.pushSubscription.deleteMany({
      where: { usuarioId: u.id, endpoint: body.endpoint },
    });
  }
  return NextResponse.json({ ok: true });
}
