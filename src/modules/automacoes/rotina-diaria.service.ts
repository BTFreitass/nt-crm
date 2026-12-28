import "server-only";
import { prisma } from "@/lib/prisma";
import { diaSP, inicioDoDia } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { dispararAutomacaoWhatsApp } from "@/modules/integracoes/whatsapp-automacao.service";
import { classificarAlertaTrial, ehAniversarioNaData } from "./rotina-diaria.regras";

export type ResultadoRotinaDiaria = {
  aniversariantesNotificados: number;
  aniversariosWhatsAppEnviados: number;
  trialsAlertados: number;
  trialsExpirados: number;
};

/** Envia notificações (sininho + Web Push) e WhatsApp opcional para aniversariantes do dia, com deduplicação diária. */
export async function processarAniversariosHoje(opts?: {
  empresaId?: string;
  agora?: Date;
}): Promise<{ aniversariantesNotificados: number; aniversariosWhatsAppEnviados: number }> {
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
  const titulo = "🎂 Aniversário hoje!";

  for (const l of leads) {
    if (!l.pessoa.nascimento) continue;
    const chave = `${l.empresaId}:${l.pessoa.id}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);

    const check = ehAniversarioNaData(l.pessoa.nascimento, hojeSp);
    if (!check.fazAniversario) continue;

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
  }

  return { aniversariantesNotificados, aniversariosWhatsAppEnviados };
}

/** Alerta Gestores e Super-Admins sobre trials em D-3, D-1, vencendo hoje ou expirados. */
export async function processarAlertasTrial(opts?: {
  agora?: Date;
}): Promise<{ trialsAlertados: number; trialsExpirados: number }> {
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

  for (const emp of empresasTrial) {
    if (!emp.trialAte) continue;
    const alerta = classificarAlertaTrial(emp.trialAte, agora);
    if (!alerta) continue;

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
  }

  return { trialsAlertados, trialsExpirados };
}

export async function executarRotinaDiaria(opts?: {
  empresaId?: string;
  agora?: Date;
}): Promise<ResultadoRotinaDiaria> {
  const { aniversariantesNotificados, aniversariosWhatsAppEnviados } = await processarAniversariosHoje(opts);
  if (opts?.empresaId) {
    return { aniversariantesNotificados, aniversariosWhatsAppEnviados, trialsAlertados: 0, trialsExpirados: 0 };
  }
  const { trialsAlertados, trialsExpirados } = await processarAlertasTrial({ agora: opts?.agora });
  return { aniversariantesNotificados, aniversariosWhatsAppEnviados, trialsAlertados, trialsExpirados };
}
