import { describe, expect, it } from "vitest";
import { escaparCsv, resumirUserAgent, sanitizarTextoLog } from "./sanitizar";

describe("sanitização e formatação de auditoria", () => {
  it("oculta senhas, tokens e Bearer antes de gravar no banco", () => {
    const bruto = 'Erro ao enviar {"senha":"minhaSenha123","email":"a@b.com"} Authorization: Bearer abc.def.ghi token=xyz999';
    const limpo = sanitizarTextoLog(bruto)!;
    expect(limpo).not.toContain("minhaSenha123");
    expect(limpo).not.toContain("abc.def.ghi");
    expect(limpo).not.toContain("xyz999");
    expect(limpo).toContain("[OCULTO]");
    expect(limpo).toContain("a@b.com");
  });

  it("resume User-Agent em formato legível", () => {
    expect(resumirUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36")).toBe("Chrome · Windows");
    expect(resumirUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe("Safari · iOS");
  });

  it("escapa CSV corretamente protegendo contra fórmula injection", () => {
    expect(escaparCsv("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escaparCsv("valor;com;ponto")).toBe('"valor;com;ponto"');
  });
});
