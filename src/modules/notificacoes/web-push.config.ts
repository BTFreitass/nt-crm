export type EnvWebPush = Record<string, string | undefined>;

/** Retorna as chaves VAPID configuradas (ou null se o Web Push estiver desativado). */
export function obterConfigWebPush(env: EnvWebPush = process.env) {
  const publicKey = env.VAPID_PUBLIC_KEY || env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: env.VAPID_SUBJECT || "mailto:contato@ntlabs.dev.br" };
}

export function webPushConfigurado(env: EnvWebPush = process.env): boolean {
  return obterConfigWebPush(env) !== null;
}
