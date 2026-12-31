import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { exigirLimitePlano, alterarPlanoEmpresa, pagarFaturaSaaS } from "@/modules/saas/planos.service";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { intervaloMesAtualSP } from "@/modules/relatorios/metricas.regras";
import { podeReservar, podeEscolherCorretor } from "@/modules/reservas/reservas.policy";
import { ehEtapaBloqueadaParaCorretor } from "@/modules/workflow/bloqueio-corretor";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;

beforeAll(async () => {
  c = await criarCenario();
});

afterAll(() => limparCenario(c));

describe("Onda 3 — Monetização SaaS, Permissões, Métricas e Regras Funcionais", () => {
  it("FUN-02 / SEG-18: GESTOR não pode dar baixa na própria fatura nem ativar plano pago sem confirmação", async () => {
    const empAntes = await prisma.empresa.findUniqueOrThrow({ where: { id: c.empresas.empA.id } });

    // Gestor (não superAdmin) solicita plano pago -> gera fatura ABERTA mas NÃO ativa limites ainda
    await alterarPlanoEmpresa({ ...c.ctx.gestorA, superAdmin: false }, "profissional");
    const empDepois = await prisma.empresa.findUniqueOrThrow({ where: { id: c.empresas.empA.id } });
    expect(empDepois.plano).toBe(empAntes.plano);

    const fatura = await prisma.faturaSaaS.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, status: "ABERTA" },
      orderBy: { criadoEm: "desc" },
    });

    // Gestor comum não pode marcar a própria fatura como PAGA
    await expect(pagarFaturaSaaS({ ...c.ctx.gestorA, superAdmin: false }, fatura.id)).rejects.toThrow(/Super-Admin/i);

    // Super-Admin consegue confirmar e ativa o plano + limites
    await pagarFaturaSaaS({ ...c.ctx.gestorA, superAdmin: true }, fatura.id);
    const empAtivada = await prisma.empresa.findUniqueOrThrow({ where: { id: c.empresas.empA.id } });
    expect(empAtivada.plano).toBe("profissional");
    expect(empAtivada.statusAssinatura).toBe("ATIVA");
  });

  it("FUN-02: exigirLimitePlano bloqueia quando empresa atinge limite ou está INADIMPLENTE", async () => {
    await prisma.empresa.update({
      where: { id: c.empresas.empB.id },
      data: { limiteLeads: 0, statusAssinatura: "ATIVA", bloqueadaMotivo: null },
    });
    await expect(exigirLimitePlano(c.empresas.empB.id, "leads")).rejects.toThrow(/Limite do plano atingido/i);

    await prisma.empresa.update({
      where: { id: c.empresas.empB.id },
      data: { limiteLeads: 500, statusAssinatura: "INADIMPLENTE", bloqueadaMotivo: "Fatura vencida." },
    });
    await expect(exigirLimitePlano(c.empresas.empB.id, "leads")).rejects.toThrow(/bloqueada|Fatura vencida/i);

    // Restaura
    await prisma.empresa.update({
      where: { id: c.empresas.empB.id },
      data: { statusAssinatura: "ATIVA", bloqueadaMotivo: null },
    });
  });

  it("FUN-03 / SEG-17: exigirPermissaoGrupo restringe ações de usuários atribuídos a grupos customizados", async () => {
    // Sem grupo atribuído: mantém permissão padrão do perfil
    await expect(exigirPermissaoGrupo(c.ctx.corretor1, "leads.criar")).resolves.toBeUndefined();

    // Com grupo customizado que só permite 'disponibilidade.ver': bloqueia 'leads.criar'
    const grupo = await prisma.grupoPermissao.create({
      data: {
        empresaId: c.empresas.empA.id,
        escopoPerfil: "GESTOR",
        nome: "Somente Consulta",
        permissoes: ["disponibilidade.ver"],
        membros: { create: { usuarioId: c.usuarios.corretor1.id } },
      },
    });

    await expect(exigirPermissaoGrupo(c.ctx.corretor1, "disponibilidade.ver")).resolves.toBeUndefined();
    await expect(exigirPermissaoGrupo(c.ctx.corretor1, "leads.criar")).rejects.toThrow(/grupo de permissão/i);

    // Gestor sempre passa
    await expect(exigirPermissaoGrupo(c.ctx.gestorA, "leads.criar")).resolves.toBeUndefined();

    await prisma.grupoPermissao.delete({ where: { id: grupo.id } });
  });

  it("FUN-11 / FUN-13: intervaloMesAtualSP delimita início e fim do mês em America/Sao_Paulo", () => {
    // 01/05/2026 01:30 UTC ainda é 30/04/2026 22:30 em São Paulo!
    const dataSpAbril = new Date("2026-05-01T01:30:00Z");
    const r = intervaloMesAtualSP(dataSpAbril);
    expect(r.competencia).toBe("2026-04");
    expect(r.inicio.toISOString()).toBe("2026-04-01T03:00:00.000Z");
    expect(r.fim.toISOString()).toBe("2026-05-01T03:00:00.000Z");
  });

  it("FUN-15: ehEtapaBloqueadaParaCorretor respeita flag explícita bloqueiaCorretor no banco", () => {
    expect(ehEtapaBloqueadaParaCorretor({ nome: "Etapa Personalizada", bloqueiaCorretor: true })).toBe(true);
    expect(ehEtapaBloqueadaParaCorretor({ nome: "Em atendimento", bloqueiaCorretor: false })).toBe(false);
  });

  it("FUN-16: COORDENADOR pode reservar e escolher corretor", () => {
    const ctxCoord = { ...c.ctx.gestorA, perfil: "COORDENADOR" as const };
    expect(podeReservar(ctxCoord)).toBe(true);
    expect(podeEscolherCorretor(ctxCoord)).toBe(true);
  });
});
