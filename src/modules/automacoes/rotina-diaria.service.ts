import "server-only";
import { prisma } from "@/lib/prisma";
import { diaSP, inicioDoDia } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import { expurgarLogsAntigos, registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { dispararAutomacaoWhatsApp } from "@/modules/integracoes/whatsapp-automacao.service";
import { classificarAlertaTrial, ehAniversarioNaData } from "./rotina-diaria.regras";

export type ResultadoRotinaDiaria = {
  aniversariantesNotificados: number;
  aniversariosWhatsAppEnviados: number;
  trialsAlertados: number;
  trialsExpirados: number;
  logsExpurgados?: {
    diasRetencao: number;
    webhookLogs: number;
    integracaoLogs: number;
    analisesIa: number;
    logsSistema: number;
  };
  erros: string[];
};

/** Envia notificações (sininho + Web Push) e WhatsApp opcional para aniversariantes do dia, com deduplicação diária e isolamento por item. */
export async function processarAniversariosHoje(opts?: {
  empresaId?: string;
  agora?: Date;
}): Promise<{ aniversariantesNotificados: number; aniversariosWhatsAppEnviados: number; erros: string[] }> {
  const agora = opts?.agora ?? new Date();
  const hojeSp = diaSP(agora);
  const inicioHoje = inicioDoDia(hojeSp);

  const leads = await prisma.lead.findMany({
    where: {
      ...(opts?.empresaId ? { empresaId: opts.empresaId } : { empresa: { ativa: true } }),
      pessoa: { nascimento: { not: null } },
    },
    select: {
      id: true,
      empresaId: true,
      corretorId: true,
      empresa: { select: { nome: true } },
      corretor: { select: { ativo: true } },
      pessoa: { select: { id: true, nome: true, telefone: true, nascimento: true } },
    },
    orderBy: { atualizadoEm: "desc" },
    take: 1000,
  });

  const vistos = new Set<string>();
  let aniversariantesNotificados = 0;
  let aniversariosWhatsAppEnviados = 0;
  const erros: string[] = [];
  const titulo = "🎂 Aniversário hoje!";

  for (const l of leads) {
    if (!l.pessoa.nascimento) continue;
    const chave = `${l.empresaId}:${l.pessoa.id}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);

    const check = ehAniversarioNaData(l.pessoa.nascimento, hojeSp);
    if (!check.fazAniversario) continue;

    try {
      const jaNotificado = await prisma.notificacao.findFirst({
        where: {
          empresaId: l.empresaId,
          titulo,
          texto: { startsWith: `${l.pessoa.nome} faz aniversário` },
          criadoEm: { gte: inicioHoje },
        },
        select: { id: true },
      });
      if (jaNotificado) continue;

      const texto = `${l.pessoa.nome} faz aniversário hoje${check.idade ? ` (${check.idade} anos)` : ""}! Aproveite para enviar os parabéns e reaquecer o contato.`;

      if (l.corretorId && l.corretor?.ativo) {
        await notificar(prisma, {
          empresaId: l.empresaId,
          usuarioId: l.corretorId,
          titulo,
          texto,
          link: `${PAINEIS.CORRETOR.rota}/leads/${l.id}`,
        });
      } else {
        await notificarLideranca(prisma, {
          empresaId: l.empresaId,
          titulo,
          texto,
          linkGestor: `${PAINEIS.GESTOR.rota}/leads/${l.id}`,
          linkCoordenador: `${PAINEIS.COORDENADOR.rota}/leads/${l.id}`,
        });
      }
      const waRes = await dispararAutomacaoWhatsApp({
        empresaId: l.empresaId,
        evento: "ANIVERSARIO_CLIENTE",
        telefone: l.pessoa.telefone,
        leadId: l.id,
        autorInteracaoId: l.corretorId,
        vars: { nome: l.pessoa.nome, empresa: l.empresa.nome },
      });
      if (waRes.enviado) aniversariosWhatsAppEnviados += 1;

      aniversariantesNotificados += 1;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      erros.push(`aniversario:${l.id}:${msg}`);
      void registrarLogSistema({
        empresaId: l.empresaId,
        nivel: "ERROR",
        categoria: "SISTEMA",
        modulo: "RotinaDiaria",
        acao: "erro_aniversario",
        entidade: "Lead",
        entidadeId: l.id,
        mensagem: `Erro ao notificar aniversário do lead ${l.id}: ${msg}`,
        rota: "/api/cron/vencimentos",
      });
    }
  }

  return { aniversariantesNotificados, aniversariosWhatsAppEnviados, erros };
}

/** Alerta Gestores e Super-Admins sobre trials em D-3, D-1, vencendo hoje ou expirados, com isolamento por empresa. */
export async function processarAlertasTrial(opts?: {
  agora?: Date;
}): Promise<{ trialsAlertados: number; trialsExpirados: number; erros: string[] }> {
  const agora = opts?.agora ?? new Date();
  const inicioHoje = inicioDoDia(diaSP(agora));
  const janelaExpirado = new Date(agora.getTime() - 3 * 86_400_000);

  const [empresasTrial, superAdmins] = await Promise.all([
    prisma.empresa.findMany({
      where: { ativa: true, statusAssinatura: "TRIAL", trialAte: { not: null } },
      select: { id: true, nome: true, trialAte: true },
      take: 300,
    }),
    prisma.usuario.findMany({
      where: { superAdmin: true, ativo: true },
      select: { id: true, empresaId: true },
    }),
  ]);

  let trialsAlertados = 0;
  let trialsExpirados = 0;
  const erros: string[] = [];

  for (const emp of empresasTrial) {
    if (!emp.trialAte) continue;
    const alerta = classificarAlertaTrial(emp.trialAte, agora);
    if (!alerta) continue;

    try {
      let titulo: string;
      let texto: string;
      if (alerta.nivel === "D3") {
        titulo = "⏳ Seu teste grátis termina em 3 dias";
        texto = `O período de avaliação da ${emp.nome} termina em 3 dias. Escolha um plano em Configurações → Plano e cobrança para continuar sem interrupções.`;
      } else if (alerta.nivel === "D1") {
        titulo = "⚠️ Último dia do seu teste grátis!";
        texto = `O período de avaliação da ${emp.nome} vence amanhã. Ative seu plano para manter sua equipe operando normalmente.`;
      } else if (alerta.nivel === "HOJE") {
        titulo = "🚨 Seu teste grátis vence hoje";
        texto = `Hoje é o último dia de avaliação da ${emp.nome}. Ative sua assinatura em Plano e cobrança.`;
      } else {
        titulo = "🔒 Período de teste grátis encerrado";
        texto = `O período de avaliação da ${emp.nome} encerrou há ${Math.abs(alerta.diasRestantes)} dia(s). Escolha um plano para regularizar sua assinatura.`;
      }

      const desde = alerta.nivel === "EXPIRADO" ? janelaExpirado : inicioHoje;
      const jaAlertado = await prisma.notificacao.findFirst({
        where: { empresaId: emp.id, titulo, criadoEm: { gte: desde } },
        select: { id: true },
      });

      if (!jaAlertado) {
        await notificarLideranca(prisma, {
          empresaId: emp.id,
          titulo,
          texto,
          linkGestor: "/gestor/configuracoes/plano",
        });
        trialsAlertados += 1;
        if (alerta.nivel === "EXPIRADO") trialsExpirados += 1;
      }

      if (alerta.nivel === "D1" || alerta.nivel === "HOJE" || alerta.nivel === "EXPIRADO") {
        const tituloSa = `Trial ${alerta.nivel}: ${emp.nome}`;
        for (const sa of superAdmins) {
          const saJaAlertado = await prisma.notificacao.findFirst({
            where: { empresaId: sa.empresaId, usuarioId: sa.id, titulo: tituloSa, criadoEm: { gte: desde } },
            select: { id: true },
          });
          if (saJaAlertado) continue;
          await notificar(prisma, {
            empresaId: sa.empresaId,
            usuarioId: sa.id,
            titulo: tituloSa,
            texto: `A empresa ${emp.nome} está com alerta de trial (${alerta.nivel}). Acompanhe no painel Super-Admin.`,
            link: "/super-admin",
          });
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      erros.push(`trial:${emp.id}:${msg}`);
      void registrarLogSistema({
        empresaId: emp.id,
        nivel: "ERROR",
        categoria: "SISTEMA",
        modulo: "RotinaDiaria",
        acao: "erro_alerta_trial",
        entidade: "Empresa",
        entidadeId: emp.id,
        mensagem: `Erro ao alertar trial da empresa ${emp.id}: ${msg}`,
        rota: "/api/cron/vencimentos",
      });
    }
  }

  return { trialsAlertados, trialsExpirados, erros };
}

export async function executarRotinaDiaria(opts?: {
  empresaId?: string;
  agora?: Date;
}): Promise<ResultadoRotinaDiaria> {
  const erros: string[] = [];
  let aniversariantesNotificados = 0;
  let aniversariosWhatsAppEnviados = 0;
  let trialsAlertados = 0;
  let trialsExpirados = 0;

  try {
    const aniv = await processarAniversariosHoje(opts);
    aniversariantesNotificados = aniv.aniversariantesNotificados;
    aniversariosWhatsAppEnviados = aniv.aniversariosWhatsAppEnviados;
    erros.push(...aniv.erros);
  } catch (e) {
    erros.push(`aniversarios:${e instanceof Error ? e.message : String(e)}`);
  }

  let logsExpurgados: ResultadoRotinaDiaria["logsExpurgados"];
  if (!opts?.empresaId) {
    try {
      const tr = await processarAlertasTrial({ agora: opts?.agora });
      trialsAlertados = tr.trialsAlertados;
      trialsExpirados = tr.trialsExpirados;
      erros.push(...tr.erros);
    } catch (e) {
      erros.push(`trials:${e instanceof Error ? e.message : String(e)}`);
    }
    try {
      logsExpurgados = await expurgarLogsAntigos({ agora: opts?.agora });
    } catch (e) {
      erros.push(`expurgo_logs:${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { aniversariantesNotificados, aniversariosWhatsAppEnviados, trialsAlertados, trialsExpirados, logsExpurgados, erros };
}
