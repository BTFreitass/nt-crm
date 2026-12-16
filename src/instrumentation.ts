import type { Instrumentation } from "next";

export async function register() {
  // Inicialização padrão do Next.js Instrumentation
}

/**
 * Captura erros reais de Server Components / rotas no servidor (em produção o navegador
 * só vê "Minified React error #441") e grava a mensagem real + stack trace no LogSistema.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { registrarLogSistema } = await import("@/modules/auditoria/auditoria.service");
    const e = err as Error & { digest?: string };
    const detalhes = [
      e?.digest ? `digest: ${e.digest}` : null,
      `routeType: ${context.routeType} (${context.renderSource ?? "n/a"})`,
      `routePath: ${context.routePath}`,
      e?.stack || `${e?.name ?? "Error"}: ${e?.message ?? String(err)}`,
    ]
      .filter(Boolean)
      .join("\n");

    await registrarLogSistema({
      nivel: "ERROR",
      categoria: "ERRO_SERVIDOR",
      modulo: "Servidor",
      acao: "ERRO_RENDER_SERVIDOR",
      mensagem: e?.message || String(err) || "Erro de renderização no servidor",
      detalhes,
      rota: request.path,
      ip: null,
      userAgent: null,
    });
  } catch {
    // fail-safe: nunca derruba o handler de erro do Next.js
  }
};
