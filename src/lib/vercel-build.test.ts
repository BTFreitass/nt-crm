import { describe, expect, it } from "vitest";
import { executarVercelBuild, planejarPassosVercelBuild } from "../../scripts/vercel-build.mjs";

describe("vercel-build seguro (Etapa 1.1 e 1.2)", () => {
  it("não executa prisma migrate deploy quando VERCEL_ENV=preview", () => {
    const passos = planejarPassosVercelBuild("preview").map((p) => p.nome);
    expect(passos).toEqual(["prisma generate", "next build"]);
    expect(passos).not.toContain("prisma migrate deploy");
  });

  it("não executa prisma migrate deploy quando VERCEL_ENV está ausente ou em development", () => {
    expect(planejarPassosVercelBuild(undefined).map((p) => p.nome)).toEqual(["prisma generate", "next build"]);
    expect(planejarPassosVercelBuild("development").map((p) => p.nome)).toEqual(["prisma generate", "next build"]);
  });

  it("em production executa generate -> next build -> migrate deploy nessa ordem", () => {
    const passos = planejarPassosVercelBuild("production").map((p) => p.nome);
    expect(passos).toEqual(["prisma generate", "next build", "prisma migrate deploy"]);
  });

  it("interrompe antes do migrate deploy quando next build falha em production", () => {
    const chamados: string[] = [];
    const res = executarVercelBuild("production", (passo: { nome: string }) => {
      chamados.push(passo.nome);
      return passo.nome === "next build" ? 1 : 0;
    });
    expect(res.ok).toBe(false);
    expect(res.passoFalhou).toBe("next build");
    expect(chamados).toEqual(["prisma generate", "next build"]);
    expect(chamados).not.toContain("prisma migrate deploy");
  });

  it("executa migrate deploy em production quando generate e next build passam", () => {
    const chamados: string[] = [];
    const res = executarVercelBuild("production", (passo: { nome: string }) => {
      chamados.push(passo.nome);
      return 0;
    });
    expect(res.ok).toBe(true);
    expect(chamados).toEqual(["prisma generate", "next build", "prisma migrate deploy"]);
  });
});
