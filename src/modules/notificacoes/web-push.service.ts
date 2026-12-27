import "server-only";
import { after } from "next/server";
import webpush from "web-push";
import { prisma } from "@/lib/prisma";
import { obterConfigWebPush } from "./web-push.config";

export type EnvioWebPush = { usuarioId: string; title: string; body: string; url?: string | null };

async function executarEnvio(empresaId: string, envios: EnvioWebPush[]) {
  try {
    const config = obterConfigWebPush();
    if (!config) return;
    webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);

    const ids = Array.from(new Set(envios.map((e) => e.usuarioId)));
    const assinaturas = await prisma.pushSubscription.findMany({ where: { empresaId, usuarioId: { in: ids } } });
    if (assinaturas.length === 0) return;

    const expirados: string[] = [];
    await Promise.allSettled(
      assinaturas.flatMap((sub) =>
        envios
          .filter((e) => e.usuarioId === sub.usuarioId)
          .map(async (e) => {
            try {
              await webpush.sendNotification(
                { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
                JSON.stringify({ title: e.title, body: e.body, url: e.url || "/" }),
                { TTL: 3600 },
              );
            } catch (err) {
              const status = (err as { statusCode?: number }).statusCode;
              if (status === 404 || status === 410) expirados.push(sub.id);
            }
          }),
      ),
    );

    if (expirados.length > 0) {
      await prisma.pushSubscription.deleteMany({ where: { id: { in: Array.from(new Set(expirados)) } } });
    }
  } catch {
    // Web Push nunca pode quebrar o fluxo principal.
  }
}

/** Dispara Web Push em segundo plano (fire-and-forget). Sem chaves VAPID, não faz nada. */
export function agendarWebPush(empresaId: string, envios: EnvioWebPush[]) {
  if (envios.length === 0 || !obterConfigWebPush()) return;
  try {
    after(() => executarEnvio(empresaId, envios));
  } catch {
    void executarEnvio(empresaId, envios);
  }
}
