import { describe, expect, it } from "vitest";
import { obterConfigWebPush, webPushConfigurado } from "./web-push.config";

describe("web push config", () => {
  it("fica desativado sem chaves VAPID", () => {
    expect(webPushConfigurado({})).toBe(false);
    expect(webPushConfigurado({ VAPID_PUBLIC_KEY: "pub" })).toBe(false);
    expect(webPushConfigurado({ VAPID_PRIVATE_KEY: "priv" })).toBe(false);
  });

  it("ativa com VAPID_PUBLIC_KEY ou NEXT_PUBLIC_VAPID_PUBLIC_KEY + privada", () => {
    expect(webPushConfigurado({ VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" })).toBe(true);
    expect(webPushConfigurado({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" })).toBe(true);
  });

  it("usa subject padrão quando não informado", () => {
    const c = obterConfigWebPush({ VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" });
    expect(c?.subject).toBe("mailto:contato@ntlabs.dev.br");
    expect(obterConfigWebPush({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b", VAPID_SUBJECT: "mailto:x@y.z" })?.subject).toBe("mailto:x@y.z");
  });
});
