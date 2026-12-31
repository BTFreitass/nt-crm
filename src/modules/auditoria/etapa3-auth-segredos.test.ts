import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { authConfig } from "@/auth.config";
import { criptografarSegredo, descriptografarSegredo, precisaRecriptografarSegredo } from "@/lib/cripto";
import { prisma } from "@/lib/prisma";
import { verificarRateLimitPersistente } from "@/lib/protecao-ip";
import {
  confirmarAtivacaoTotp,
  desativarTotp,
  iniciarConfiguracaoTotp,
  LIMITE_FALHAS_LOGIN,
  redefinirSenha,
  verificarCredenciais,
} from "@/modules/auth/auth.service";
import { gerarSenhaAleatoria } from "@/modules/auth/senhas.regras";
import { gerarCodigoTotp } from "@/modules/auth/totp";
import { cadastrarNovaEmpresa } from "@/modules/saas/onboarding.service";
import { verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import { redefinirSenhaAleatoriaUsuario, salvarUsuarioComSenha, trocarSenha } from "@/modules/usuarios/usuarios.service";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;
const sufixo = Math.random().toString(36).slice(2, 7);

beforeAll(async () => {
  c = await criarCenario();
});

afterAll(async () => {
  await prisma.rateLimitRegistro.deleteMany({
    where: { chave: { contains: `etapa3-${sufixo}` } },
  });
  await limparCenario(c);
});

describe("Etapa 3: login, sessão e segredos", () => {
  it("3.1: callback jwt ignora versaoSessao enviada pelo cliente, mas mantém troca de perfilAtivo", async () => {
    const tokenInicial = {
      usuarioId: c.usuarios.gestorA.id,
      empresaId: c.empresas.empA.id,
      perfis: ["GESTOR", "CORRETOR"] as const,
      perfilAtivo: "GESTOR" as const,
      imobiliariaId: null,
      correspondenteId: null,
      superAdmin: false,
      versaoSessao: 1,
    };

    const jwtFn = authConfig.callbacks.jwt;
    const aposAtaque = await jwtFn({
      token: { ...tokenInicial, perfis: [...tokenInicial.perfis] },
      trigger: "update",
      session: { versaoSessao: 99, perfilAtivo: "CORRETOR" },
    } as never);

    expect(aposAtaque.versaoSessao).toBe(1);
    expect(aposAtaque.perfilAtivo).toBe("CORRETOR");
  });

  it("3.2: lista unificada proíbe senhas padrão em criação, troca, redefinição e onboarding; gera senha aleatória individual", async () => {
    // Criação sem senha gera senha aleatória forte individual
    const criado = await salvarUsuarioComSenha(c.ctx.gestorA, null, {
      nome: "Corretor Aleatorio",
      email: `aleat-${sufixo}@teste.com`,
      perfis: ["CORRETOR"],
    });
    expect(criado.senhaGerada).toBeTruthy();
    expect(criado.senhaGerada!.length).toBeGreaterThanOrEqual(12);
    const uCriado = await prisma.usuario.findUniqueOrThrow({ where: { id: criado.id } });
    expect(uCriado.deveTrocarSenha).toBe(true);
    expect(await bcrypt.compare(criado.senhaGerada!, uCriado.senhaHash)).toBe(true);

    // Criação com senha proibida falha
    await expect(
      salvarUsuarioComSenha(c.ctx.gestorA, null, {
        nome: "Corretor Fraco",
        email: `fraco-${sufixo}@teste.com`,
        perfis: ["CORRETOR"],
        senha: "ntcrm123",
      }),
    ).rejects.toThrow("bloqueadas");

    // Reset pelo gestor gera senha aleatória nova e incrementa versaoSessao
    const reset = await redefinirSenhaAleatoriaUsuario(c.ctx.gestorA, criado.id);
    expect(reset.senhaGerada).not.toBe(criado.senhaGerada);
    const uReset = await prisma.usuario.findUniqueOrThrow({ where: { id: criado.id } });
    expect(uReset.versaoSessao).toBe(uCriado.versaoSessao + 1);
    expect(uReset.deveTrocarSenha).toBe(true);

    // Troca de senha bloqueia senha proibida
    await expect(
      trocarSenha(
        {
          usuarioId: criado.id,
          empresaId: c.empresas.empA.id,
          perfil: "CORRETOR",
          imobiliariaId: null,
          correspondenteId: null,
        },
        { atual: reset.senhaGerada, nova: "senha123", confirmacao: "senha123" },
      ),
    ).rejects.toThrow("bloqueadas");

    // Redefinição por token bloqueia senha proibida e aceita senha forte
    const tokenBruto = randomBytes(16).toString("hex");
    await prisma.tokenSenha.create({
      data: {
        usuarioId: criado.id,
        tokenHash: createHash("sha256").update(tokenBruto).digest("hex"),
        expiraEm: new Date(Date.now() + 60_000),
      },
    });
    await expect(redefinirSenha(tokenBruto, "12345678")).rejects.toThrow("bloqueadas");
    const novaForte = gerarSenhaAleatoria();
    await redefinirSenha(tokenBruto, novaForte);
    const uAposReset = await prisma.usuario.findUniqueOrThrow({ where: { id: criado.id } });
    expect(await bcrypt.compare(novaForte, uAposReset.senhaHash)).toBe(true);
    expect(uAposReset.deveTrocarSenha).toBe(false);

    // Onboarding bloqueia senha proibida
    await expect(
      cadastrarNovaEmpresa({
        nomeEmpresa: "Imob Fraca",
        nomeGestor: "Gestor Fraco",
        email: `onb-${sufixo}@teste.com`,
        senha: "ntcrm123",
        aceiteTermos: true,
      }),
    ).rejects.toThrow("bloqueadas");

    // Em produção, login com senha padrão conhecida é recusado com senhaPadraoBloqueada
    await prisma.usuario.update({
      where: { id: criado.id },
      data: { senhaHash: await bcrypt.hash("ntcrm123", 10), falhasLogin: 0, bloqueadoAte: null },
    });
    vi.stubEnv("NODE_ENV", "production");
    try {
      const resProd = await verificarCredenciais(uCriado.email, "ntcrm123");
      expect(resProd).toMatchObject({ senhaPadraoBloqueada: true });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("3.2/2FA: login completo com 2FA (ativação, código TOTP, código de recuperação e desativação)", async () => {
    const senhaForte = gerarSenhaAleatoria();
    const email = `totp-${sufixo}@teste.com`;
    const { id } = await salvarUsuarioComSenha(c.ctx.gestorA, null, {
      nome: "Usuario 2FA",
      email,
      perfis: ["CORRETOR"],
      senha: senhaForte,
    });
    await prisma.usuario.update({ where: { id }, data: { deveTrocarSenha: false } });

    const { segredo } = await iniciarConfiguracaoTotp(id);
    const codigoValido = gerarCodigoTotp(segredo);
    const { codigosBackup } = await confirmarAtivacaoTotp(id, codigoValido);
    expect(codigosBackup.length).toBeGreaterThanOrEqual(4);

    // Sem código 2FA -> exigeTotp
    const semCodigo = await verificarCredenciais(email, senhaForte);
    expect(semCodigo).toMatchObject({ exigeTotp: true });

    // Com código TOTP válido -> autentica
    const comTotp = await verificarCredenciais(email, senhaForte, gerarCodigoTotp(segredo));
    expect(comTotp && "id" in comTotp ? comTotp.id : null).toBe(id);

    // Com código de recuperação -> autentica e consome o código
    const comBackup = await verificarCredenciais(email, senhaForte, codigosBackup[0], { consumirCodigoRecuperacao: true });
    expect(comBackup && "id" in comBackup ? comBackup.id : null).toBe(id);
    const repetido = await verificarCredenciais(email, senhaForte, codigosBackup[0], { consumirCodigoRecuperacao: true });
    expect(repetido).toBeNull();

    // Desativar 2FA
    await desativarTotp(id, senhaForte);
    const sem2fa = await verificarCredenciais(email, senhaForte);
    expect(sem2fa && "id" in sem2fa ? sem2fa.id : null).toBe(id);
  });

  it("3.3: falhas simultâneas de login contam atomicamente e bloqueiam ao atingir o limite", async () => {
    const email = `corrida-${sufixo}@teste.com`;
    const { id } = await salvarUsuarioComSenha(c.ctx.gestorA, null, {
      nome: "Usuario Corrida",
      email,
      perfis: ["CORRETOR"],
      senha: gerarSenhaAleatoria(),
    });
    await prisma.usuario.update({ where: { id }, data: { deveTrocarSenha: false } });

    await Promise.all(
      Array.from({ length: LIMITE_FALHAS_LOGIN }, () => verificarCredenciais(email, "senha-errada-xyz")),
    );

    const u = await prisma.usuario.findUniqueOrThrow({ where: { id } });
    expect(u.bloqueadoAte).not.toBeNull();
    expect(u.bloqueadoAte!.getTime()).toBeGreaterThan(Date.now());
  });

  it("3.3: rate limit atômico, banimento restrito ao escopo e webhooks/logs sem banimento de IP", async () => {
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 10}`;
    const chaveA = `etapa3-${sufixo}-a:${ip}`;
    const chaveB = `etapa3-${sufixo}-b:${ip}`;

    // 4 requisições simultâneas com limite 2 -> exatamente 2 permitidas
    const resultados = await Promise.all(
      Array.from({ length: 4 }, () =>
        verificarRateLimitPersistente(chaveA, ip, {
          escopo: `etapa3-${sufixo}-a`,
          limite: 2,
          janelaMs: 60_000,
          strikesParaBloqueio: 2,
          bloqueioMs: 60_000,
        }),
      ),
    );
    expect(resultados.filter((r) => r.permitido).length).toBe(2);

    // Banimento no escopo A não afeta escopo B
    const b1 = await verificarRateLimitPersistente(chaveB, ip, {
      escopo: `etapa3-${sufixo}-b`,
      limite: 2,
      janelaMs: 60_000,
    });
    expect(b1.permitido).toBe(true);

    // Modo banirIp: false (webhooks / logs_erro) nunca bane IP (sempre 429 rate_limit)
    const chaveWh = `etapa3-${sufixo}-wh:${ip}`;
    for (let i = 0; i < 6; i++) {
      const r = await verificarRateLimitPersistente(chaveWh, ip, {
        escopo: `etapa3-${sufixo}-wh`,
        limite: 1,
        janelaMs: 60_000,
        strikesParaBloqueio: 1,
        banirIp: false,
      });
      if (i > 0) {
        expect(r.permitido).toBe(false);
        expect(r.bloqueado).toBe(false);
        expect(r.motivo).toBe("rate_limit");
      }
    }
  });

  it("3.4: suporta APP_ENCRYPTION_KEY principal mantendo leitura de valores cifrados com AUTH_SECRET e falha em produção sem chave", () => {
    // 1. Cifra originalmente só com AUTH_SECRET
    vi.stubEnv("APP_ENCRYPTION_KEY", "");
    vi.stubEnv("AUTH_SECRET", "segredo-antigo-auth-32-chars-ok!!");
    vi.stubEnv("NEXTAUTH_SECRET", "");
    const cifradoAntigo = criptografarSegredo("JBSWY3DPEHPK3PXP");

    // 2. Adiciona APP_ENCRYPTION_KEY nova: valor antigo continua legível e é sinalizado para recriptografia
    vi.stubEnv("APP_ENCRYPTION_KEY", "nova-chave-dedicada-app-encryption-key!!");
    expect(descriptografarSegredo(cifradoAntigo)).toBe("JBSWY3DPEHPK3PXP");
    expect(precisaRecriptografarSegredo(cifradoAntigo)).toBe(true);

    // 3. Novo segredo usa APP_ENCRYPTION_KEY e não precisa recriptografar
    const cifradoNovo = criptografarSegredo("JBSWY3DPEHPK3PXP");
    expect(descriptografarSegredo(cifradoNovo)).toBe("JBSWY3DPEHPK3PXP");
    expect(precisaRecriptografarSegredo(cifradoNovo)).toBe(false);

    // 4. Em produção sem nenhuma chave, criptografarSegredo lança erro claro
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ENCRYPTION_KEY", "");
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("NEXTAUTH_SECRET", "");
    expect(() => criptografarSegredo("segredo-sensivel")).toThrow("chave de criptografia");

    vi.unstubAllEnvs();
  });

  it("3.5: logger do Auth.js registra apenas o nome do erro sem dados pessoais", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const erro = new Error("session for pessoa@exemplo.com nome=Fulano perfis=GESTOR");
      erro.name = "JWTSessionError";
      authConfig.logger?.error?.(erro);
      expect(spy).toHaveBeenCalledWith("[auth]", "JWTSessionError");
      const texto = spy.mock.calls.flat().join(" ");
      expect(texto).not.toContain("pessoa@exemplo.com");
      expect(texto).not.toContain("Fulano");
    } finally {
      spy.mockRestore();
    }
  });

  it("3.7: verificarSuperAdmin ignora SUPER_ADMIN_EMAILS e usa apenas a coluna superAdmin do banco", async () => {
    await prisma.usuario.update({
      where: { id: c.usuarios.corretor1.id },
      data: { superAdmin: false, deveTrocarSenha: false },
    });
    vi.stubEnv("SUPER_ADMIN_EMAILS", c.usuarios.corretor1.email);
    try {
      expect(await verificarSuperAdmin(c.usuarios.corretor1.id)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }

    await prisma.usuario.update({
      where: { id: c.usuarios.corretor1.id },
      data: { superAdmin: true, deveTrocarSenha: false },
    });
    expect(await verificarSuperAdmin(c.usuarios.corretor1.id)).toBe(true);
    await prisma.usuario.update({
      where: { id: c.usuarios.corretor1.id },
      data: { superAdmin: false },
    });
  });
});
