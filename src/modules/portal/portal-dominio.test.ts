import { describe, expect, it } from "vitest";
import { ehHostPadraoPlataforma, normalizarDominioProprio } from "./portal-config";

describe("domínio próprio", () => {
  it("normaliza protocolo, barra final, porta e maiúsculas", () => {
    expect(normalizarDominioProprio("HTTPS://CRM.VirtusImoveis.com.br:443/entrar")).toBe("crm.virtusimoveis.com.br");
    expect(normalizarDominioProprio("imobiliaria.com.br.")).toBe("imobiliaria.com.br");
  });

  it("rejeita localhost, vercel.app e entradas inválidas", () => {
    expect(normalizarDominioProprio("localhost")).toBe("");
    expect(normalizarDominioProprio("nt-crm-eight.vercel.app")).toBe("");
    expect(normalizarDominioProprio("nao-eh-dominio")).toBe("");
    expect(normalizarDominioProprio(null)).toBe("");
  });

  it("identifica hosts padrão da plataforma", () => {
    expect(ehHostPadraoPlataforma("localhost:3000", {})).toBe(true);
    expect(ehHostPadraoPlataforma("nt-crm-eight.vercel.app", {})).toBe(true);
    expect(ehHostPadraoPlataforma("app.ntcrm.com.br", { APP_URL: "https://app.ntcrm.com.br" })).toBe(true);
    expect(ehHostPadraoPlataforma("crm.virtusimoveis.com.br", { APP_URL: "https://app.ntcrm.com.br" })).toBe(false);
  });
});
