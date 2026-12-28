import { describe, expect, it } from "vitest";
import {
  corHexSegura,
  csvCelulaSegura,
  dataUrlImagemSegura,
  escaparHtml,
  urlExternaSegura,
  validarUrlWebhookExterno,
} from "./seguranca";

describe("seguranca helpers", () => {
  it("escapa HTML contra XSS", () => {
    expect(escaparHtml(`<script>alert("x'&")</script>`)).toBe("&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;");
    expect(escaparHtml(null)).toBe("");
  });

  it("valida URLs externas contra javascript:/data:", () => {
    expect(urlExternaSegura("https://exemplo.com/a")).toBe("https://exemplo.com/a");
    expect(urlExternaSegura("/vitrine/virtus")).toBe("/vitrine/virtus");
    expect(urlExternaSegura("javascript:alert(1)")).toBeNull();
    expect(urlExternaSegura("data:text/html,<script>x</script>")).toBeNull();
    expect(urlExternaSegura("//evil.com")).toBeNull();
  });

  it("valida data URL de imagem e cor hex", () => {
    expect(dataUrlImagemSegura("data:image/png;base64,iVBORw0KGgo=")).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(dataUrlImagemSegura("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(corHexSegura("#12ab34")).toBe("#12ab34");
    expect(corHexSegura("red;background:url(x)")).toBe("#e3261c");
  });

  it("bloqueia SSRF em URLs internas e exige HTTPS em produção", () => {
    expect(validarUrlWebhookExterno("https://api.evolution.exemplo.com", { NODE_ENV: "production" }).ok).toBe(true);
    expect(validarUrlWebhookExterno("http://api.evolution.exemplo.com", { NODE_ENV: "production" }).ok).toBe(false);
    expect(validarUrlWebhookExterno("https://127.0.0.1", { NODE_ENV: "production" }).ok).toBe(false);
    expect(validarUrlWebhookExterno("https://169.254.169.254/latest", { NODE_ENV: "production" }).ok).toBe(false);
    expect(validarUrlWebhookExterno("https://192.168.0.10", { NODE_ENV: "production" }).ok).toBe(false);
    expect(validarUrlWebhookExterno("https://10.0.0.5", { NODE_ENV: "production" }).ok).toBe(false);
    expect(validarUrlWebhookExterno("https://localhost", { NODE_ENV: "production" }).ok).toBe(false);
  });

  it("protege células CSV contra formula injection", () => {
    expect(csvCelulaSegura("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(csvCelulaSegura("-42,50")).toBe(`"-42,50"`);
  });
});
