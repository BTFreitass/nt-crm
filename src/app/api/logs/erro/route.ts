import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { protegerApiPorIp } from "@/lib/protecao-ip";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";

/**
 * Recebe erros capturados pelo navegador (Error Boundary global) e grava em LogSistema.
 */
export async function POST(req: Request) {
  const bloqueio = await protegerApiPorIp(req, {
    escopo: "logs_erro",
    rota: "/api/logs/erro",
    limite: 20,
    janelaMs: 60_000,
    strikesParaBloqueio: 3,
    bloqueioMs: 15 * 60_000,
  });
  if (bloqueio) return bloqueio;
  try {
    const body = (await req.json().catch(() => ({}))) as {
      mensagem?: string;
      stack?: string;
      rota?: string;
      digest?: string;
    };
    const session = await auth().catch(() => null);
    const u = session?.user;

    await registrarLogSistema({
      empresaId: u?.empresaId ?? null,
      usuarioId: u?.id ?? null,
      usuarioNome: u ? `${u.name} (${u.email})` : "Visitante / Não autenticado",
      perfil: u?.perfilAtivo ?? null,
      nivel: "ERROR",
      categoria: "ERRO_TELA",
      modulo: "Interface",
      acao: "erro_renderizacao",
      mensagem: String(body.mensagem || "Erro inesperado na tela").slice(0, 500),
      detalhes: [body.digest ? `digest: ${body.digest}` : null, body.stack ? String(body.stack).slice(0, 2000) : null]
        .filter(Boolean)
        .join("\n"),
      rota: body.rota ? String(body.rota).slice(0, 240) : null,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
