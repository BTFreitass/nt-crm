import { NextResponse } from "next/server";
import { protegerApiPorIp } from "@/lib/protecao-ip";
import { processarWebhookLead } from "@/modules/webhooks/webhooks.service";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = new URL(request.url);
  const challenge = url.searchParams.get("hub.challenge");
  const verifyToken = url.searchParams.get("hub.verify_token");
  if (challenge && verifyToken === token) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ ok: true, mensagem: "Endpoint de webhook NT CRM ativo. Envie POST com JSON do lead." });
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const bloqueio = await protegerApiPorIp(request, {
    escopo: "webhook_leads",
    rota: "/api/webhooks/leads",
    chaveExtra: token.slice(0, 12),
    limite: 60,
    janelaMs: 60_000,
    strikesParaBloqueio: 4,
    bloqueioMs: 15 * 60_000,
  });
  if (bloqueio) return bloqueio;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, erro: "Corpo JSON inválido." }, { status: 400 });
  }
  const resultado = await processarWebhookLead(token, body);
  return NextResponse.json(resultado, { status: resultado.status });
}
