import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import { sanitizarTextoLog } from "./sanitizar";

export type NivelLog = "INFO" | "WARN" | "ERROR";
export type CategoriaLog = "ACAO" | "SEGURANCA" | "ERRO_SERVIDOR" | "ERRO_TELA" | "SISTEMA";

export interface NovoLogSistema {
  empresaId?: string | null;
  usuarioId?: string | null;
  usuarioNome?: string | null;
  perfil?: string | null;
  nivel?: NivelLog;
  categoria?: CategoriaLog;
  modulo: string;
  acao: string;
  entidade?: string | null;
  entidadeId?: string | null;
  mensagem: string;
  detalhes?: string | null;
  rota?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

export async function extrairOrigemRequisicao(): Promise<{ ip: string | null; userAgent: string | null; rota: string | null }> {
  try {
    const h = await headers();
    const xff = h.get("x-forwarded-for");
    const ip = xff ? xff.split(",")[0]?.trim() || null : h.get("x-real-ip") || null;
    const userAgent = h.get("user-agent")?.slice(0, 300) || null;
    const referer = h.get("referer");
    let rota: string | null = null;
    if (referer) {
      try {
        rota = new URL(referer).pathname;
      } catch {
        rota = null;
      }
    }
    return { ip, userAgent, rota };
  } catch {
    return { ip: null, userAgent: null, rota: null };
  }
}

/**
 * Grava um evento em LogSistema em modo fail-safe (nunca interrompe a operação principal).
 */
export async function registrarLogSistema(dados: NovoLogSistema): Promise<void> {
  try {
    const origem = dados.ip === undefined || dados.userAgent === undefined ? await extrairOrigemRequisicao() : null;
    await prisma.logSistema.create({
      data: {
        empresaId: dados.empresaId ?? null,
        usuarioId: dados.usuarioId ?? null,
        usuarioNome: dados.usuarioNome?.slice(0, 160) ?? null,
        perfil: dados.perfil ?? null,
        nivel: dados.nivel ?? "INFO",
        categoria: dados.categoria ?? "ACAO",
        modulo: dados.modulo.slice(0, 80),
        acao: dados.acao.slice(0, 100),
        entidade: dados.entidade ?? null,
        entidadeId: dados.entidadeId ?? null,
        mensagem: sanitizarTextoLog(dados.mensagem, 600) ?? "Evento registrado",
        detalhes: sanitizarTextoLog(dados.detalhes, 2500),
        rota: (dados.rota ?? origem?.rota)?.slice(0, 240) ?? null,
        ip: (dados.ip ?? origem?.ip)?.slice(0, 80) ?? null,
        userAgent: (dados.userAgent ?? origem?.userAgent)?.slice(0, 300) ?? null,
      },
    });
  } catch (err) {
    console.error("[auditoria] falha ao gravar LogSistema:", err);
  }
}

/**
 * Etapa 8.3: Expurgo automático de logs técnicos (WebhookLog, IntegracaoLog, AnaliseIA, LogSistema)
 * com retenção configurável via `DIAS_RETENCAO_LOGS` (padrão 90 dias, mínimo 7 dias).
 */
export async function expurgarLogsAntigos(opts?: {
  diasRetencao?: number;
  agora?: Date;
}): Promise<{
  diasRetencao: number;
  webhookLogs: number;
  integracaoLogs: number;
  analisesIa: number;
  logsSistema: number;
}> {
  const envDias = Number(process.env.DIAS_RETENCAO_LOGS ?? "");
  const diasBruto = opts?.diasRetencao ?? (Number.isFinite(envDias) && envDias > 0 ? envDias : 90);
  const diasRetencao = Math.max(7, Math.floor(diasBruto));
  const agora = opts?.agora ?? new Date();
  const corte = new Date(agora.getTime() - diasRetencao * 86_400_000);

  const [wh, intLog, ia, sys] = await Promise.all([
    prisma.webhookLog.deleteMany({ where: { criadoEm: { lt: corte } } }),
    prisma.integracaoLog.deleteMany({ where: { criadoEm: { lt: corte } } }),
    prisma.analiseIA.deleteMany({ where: { criadoEm: { lt: corte } } }),
    prisma.logSistema.deleteMany({ where: { criadoEm: { lt: corte } } }),
  ]);

  return {
    diasRetencao,
    webhookLogs: wh.count,
    integracaoLogs: intLog.count,
    analisesIa: ia.count,
    logsSistema: sys.count,
  };
}

export interface FiltrosAuditoria {
  aba?: "todos" | "alteracoes" | "seguranca" | "erros" | "integracoes";
  empresaId?: string;
  usuarioId?: string;
  nivel?: string;
  modulo?: string;
  q?: string;
  de?: string;
  ate?: string;
  limite?: number;
}

export interface EventoAuditoriaUnificado {
  id: string;
  origem: "HISTORICO" | "SISTEMA" | "INTEGRACAO" | "WEBHOOK";
  criadoEm: string;
  empresaId: string | null;
  empresaNome: string;
  usuarioId: string | null;
  usuarioNome: string;
  perfil: string | null;
  nivel: "INFO" | "WARN" | "ERROR";
  categoria: string;
  modulo: string;
  acao: string;
  entidade: string | null;
  entidadeId: string | null;
  antes: string | null;
  depois: string | null;
  mensagem: string;
  detalhes: string | null;
  rota: string | null;
  ip: string | null;
  userAgent: string | null;
}

export async function consultarAuditoriaSuperAdmin(superAdminUserId: string, filtros: FiltrosAuditoria) {
  if (!(await verificarSuperAdmin(superAdminUserId))) {
    throw new Error("Acesso restrito exclusivamente ao Super-Admin.");
  }

  const limite = Math.min(500, Math.max(20, filtros.limite ?? 150));
  const aba = filtros.aba ?? "todos";
  const dataDe = filtros.de ? new Date(`${filtros.de}T00:00:00-03:00`) : null;
  const dataAte = filtros.ate ? new Date(`${filtros.ate}T23:59:59-03:00`) : null;
  const filtroData: { gte?: Date; lte?: Date } = {};
  if (dataDe && !Number.isNaN(dataDe.getTime())) filtroData.gte = dataDe;
  if (dataAte && !Number.isNaN(dataAte.getTime())) filtroData.lte = dataAte;
  const temData = Object.keys(filtroData).length > 0;

  const [empresas, usuarios] = await Promise.all([
    prisma.empresa.findMany({ select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    prisma.usuario.findMany({
      where: filtros.empresaId ? { empresaId: filtros.empresaId } : undefined,
      select: { id: true, nome: true, email: true },
      orderBy: { nome: "asc" },
      take: 200,
    }),
  ]);
  const mapaEmpresas = new Map(empresas.map((e) => [e.id, e.nome]));
  const nomeEmpresa = (id: string | null | undefined) => (id ? mapaEmpresas.get(id) ?? "Empresa" : "Global / Sistema");

  const incluirHistorico = aba === "todos" || aba === "alteracoes";
  const incluirSistema = aba === "todos" || aba === "seguranca" || aba === "erros";
  const incluirIntegracoes = aba === "todos" || aba === "integracoes";

  const qLower = filtros.q?.trim().toLowerCase() ?? "";

  const [histRows, sysRows, intRows, whRows] = await Promise.all([
    incluirHistorico && (!filtros.nivel || filtros.nivel === "INFO")
      ? prisma.historico.findMany({
          where: {
            ...(filtros.empresaId ? { empresaId: filtros.empresaId } : {}),
            ...(filtros.usuarioId ? { usuarioId: filtros.usuarioId } : {}),
            ...(filtros.modulo ? { entidade: filtros.modulo } : {}),
            ...(temData ? { criadoEm: filtroData } : {}),
          },
          include: { usuario: { select: { nome: true, email: true } } },
          orderBy: { criadoEm: "desc" },
          take: limite,
        })
      : Promise.resolve([]),
    incluirSistema
      ? prisma.logSistema.findMany({
          where: {
            ...(filtros.empresaId ? { empresaId: filtros.empresaId } : {}),
            ...(filtros.usuarioId ? { usuarioId: filtros.usuarioId } : {}),
            ...(filtros.nivel ? { nivel: filtros.nivel } : {}),
            ...(filtros.modulo ? { modulo: filtros.modulo } : {}),
            ...(aba === "erros" ? { nivel: { in: ["ERROR", "WARN"] } } : {}),
            ...(aba === "seguranca" ? { categoria: "SEGURANCA" } : {}),
            ...(temData ? { criadoEm: filtroData } : {}),
          },
          orderBy: { criadoEm: "desc" },
          take: limite,
        })
      : Promise.resolve([]),
    incluirIntegracoes && !filtros.usuarioId
      ? prisma.integracaoLog.findMany({
          where: {
            ...(filtros.empresaId ? { empresaId: filtros.empresaId } : {}),
            ...(temData ? { criadoEm: filtroData } : {}),
          },
          orderBy: { criadoEm: "desc" },
          take: Math.min(80, limite),
        })
      : Promise.resolve([]),
    incluirIntegracoes && !filtros.usuarioId
      ? prisma.webhookLog.findMany({
          where: {
            ...(filtros.empresaId ? { empresaId: filtros.empresaId } : {}),
            ...(temData ? { criadoEm: filtroData } : {}),
          },
          orderBy: { criadoEm: "desc" },
          take: Math.min(80, limite),
        })
      : Promise.resolve([]),
  ]);

  const unificados: EventoAuditoriaUnificado[] = [];

  for (const h of histRows) {
    unificados.push({
      id: `hist-${h.id}`,
      origem: "HISTORICO",
      criadoEm: h.criadoEm.toISOString(),
      empresaId: h.empresaId,
      empresaNome: nomeEmpresa(h.empresaId),
      usuarioId: h.usuarioId,
      usuarioNome: h.usuario ? `${h.usuario.nome} (${h.usuario.email})` : "Sistema",
      perfil: null,
      nivel: "INFO",
      categoria: "ALTERACAO",
      modulo: h.entidade,
      acao: h.campo,
      entidade: h.entidade,
      entidadeId: h.entidadeId,
      antes: h.antes,
      depois: h.depois,
      mensagem: `${h.entidade} · campo "${h.campo}" alterado`,
      detalhes: null,
      rota: null,
      ip: null,
      userAgent: null,
    });
  }

  for (const s of sysRows) {
    unificados.push({
      id: `sys-${s.id}`,
      origem: "SISTEMA",
      criadoEm: s.criadoEm.toISOString(),
      empresaId: s.empresaId,
      empresaNome: nomeEmpresa(s.empresaId),
      usuarioId: s.usuarioId,
      usuarioNome: s.usuarioNome ?? "Sistema / Anônimo",
      perfil: s.perfil,
      nivel: (s.nivel === "ERROR" || s.nivel === "WARN" ? s.nivel : "INFO") as "INFO" | "WARN" | "ERROR",
      categoria: s.categoria,
      modulo: s.modulo,
      acao: s.acao,
      entidade: s.entidade,
      entidadeId: s.entidadeId,
      antes: null,
      depois: null,
      mensagem: s.mensagem,
      detalhes: s.detalhes,
      rota: s.rota,
      ip: s.ip,
      userAgent: s.userAgent,
    });
  }

  for (const i of intRows) {
    const ehErro = i.status !== "SUCESSO" && i.status !== "OK";
    unificados.push({
      id: `int-${i.id}`,
      origem: "INTEGRACAO",
      criadoEm: i.criadoEm.toISOString(),
      empresaId: i.empresaId,
      empresaNome: nomeEmpresa(i.empresaId),
      usuarioId: null,
      usuarioNome: `Integração (${i.provedor})`,
      perfil: null,
      nivel: ehErro ? "ERROR" : "INFO",
      categoria: "INTEGRACAO",
      modulo: i.tipo,
      acao: i.evento,
      entidade: i.entidade,
      entidadeId: i.entidadeId,
      antes: null,
      depois: i.status,
      mensagem: `${i.tipo} (${i.provedor}) · ${i.evento}${i.destino ? ` → ${i.destino}` : ""}`,
      detalhes: i.detalhes,
      rota: null,
      ip: null,
      userAgent: null,
    });
  }

  for (const w of whRows) {
    const ehErro = w.status !== "OK" && w.status !== "SUCESSO";
    unificados.push({
      id: `wh-${w.id}`,
      origem: "WEBHOOK",
      criadoEm: w.criadoEm.toISOString(),
      empresaId: w.empresaId,
      empresaNome: nomeEmpresa(w.empresaId),
      usuarioId: null,
      usuarioNome: "Webhook externo",
      perfil: null,
      nivel: ehErro ? "ERROR" : "INFO",
      categoria: "WEBHOOK",
      modulo: "Webhook",
      acao: w.status,
      entidade: w.leadId ? "Lead" : null,
      entidadeId: w.leadId,
      antes: null,
      depois: w.status,
      mensagem: w.mensagem ?? `Webhook recebido (${w.status})`,
      detalhes: w.payload ? sanitizarTextoLog(JSON.stringify(w.payload), 1500) : null,
      rota: "/api/webhooks/leads",
      ip: null,
      userAgent: null,
    });
  }

  unificados.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

  const filtrados = qLower
    ? unificados.filter((ev) =>
        [ev.usuarioNome, ev.modulo, ev.acao, ev.mensagem, ev.antes, ev.depois, ev.detalhes, ev.ip, ev.rota, ev.empresaNome]
          .filter(Boolean)
          .some((campo) => String(campo).toLowerCase().includes(qLower)),
      )
    : unificados;

  const eventos = filtrados.slice(0, limite);

  const resumo = {
    total: eventos.length,
    alteracoes: eventos.filter((e) => e.origem === "HISTORICO").length,
    seguranca: eventos.filter((e) => e.categoria === "SEGURANCA").length,
    erros: eventos.filter((e) => e.nivel === "ERROR").length,
    avisos: eventos.filter((e) => e.nivel === "WARN").length,
  };

  return {
    eventos,
    resumo,
    empresas,
    usuarios,
  };
}
