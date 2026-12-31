import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { diaSP, horaSP, intervalo, somarDias } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import type { CorAgenda } from "@/modules/leads/leads.schema";
import {
  listarBlocosOcupadosParticipantes,
  listarLeadsParaAgenda,
  listarParticipantesAgenda,
  listarTarefasPeriodo,
} from "@/modules/tarefas/tarefas.service";
import { CalendarioGoogle } from "./CalendarioGoogle";
import type { EventoAgenda, VisaoAgenda } from "./agenda-tipos";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function rotulo(visao: VisaoAgenda, dia: string, dias: string[]) {
  const [a, m, d] = dia.split("-").map(Number);
  if (visao === "dia") return `${DIAS[new Date(`${dia}T12:00:00-03:00`).getUTCDay()]}, ${d} de ${MESES[m - 1]} de ${a}`;
  if (visao === "mes") return `${MESES[m - 1]} de ${a}`;
  const fmt = (x: string) => x.split("-").reverse().slice(0, 2).join("/");
  return `${fmt(dias[0])} a ${fmt(dias[dias.length - 1])} · ${MESES[m - 1]} de ${a}`;
}

function normalizarVisao(raw: unknown): VisaoAgenda {
  const v = String(raw ?? "");
  if (v === "dia" || v === "semana" || v === "mes" || v === "lista") return v;
  if (v === "horarios") return "semana";
  return "semana";
}

export async function Agenda({
  perfil,
  searchParams,
}: {
  perfil: Perfil;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const visao = normalizarVisao(searchParams.visao);
  const hoje = diaSP();
  const dia =
    typeof searchParams.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.data) ? searchParams.data : hoje;

  const { inicio, fim, dias } = intervalo(visao === "lista" ? "semana" : visao, dia);

  const [tarefas, participantes, leads] = await Promise.all([
    listarTarefasPeriodo(ctx, inicio, fim),
    listarParticipantesAgenda(ctx),
    listarLeadsParaAgenda(ctx),
  ]);

  const idsVisiveis = new Set(tarefas.map((t) => t.id));
  const blocosOcupados = await listarBlocosOcupadosParticipantes(ctx, inicio, fim, participantes, idsVisiveis);

  const passo = visao === "dia" ? 1 : visao === "semana" || visao === "lista" ? 7 : 0;
  const anterior = visao === "mes" ? intervalo("mes", somarDias(dias[0], -1)).dias[0] : somarDias(dia, -passo);
  const proximo = visao === "mes" ? somarDias(dias.at(-1)!, 1) : somarDias(dia, passo);

  const eventos: EventoAgenda[] = tarefas.map((t) => {
    const duracao = t.duracaoMinutos && t.duracaoMinutos > 0 ? t.duracaoMinutos : 60;
    const fimData = t.dataFim && t.dataFim.getTime() > t.dataHora.getTime() ? t.dataFim : new Date(t.dataHora.getTime() + duracao * 60_000);
    const cargoPart = t.participante
      ? t.participante.perfis.some((p) => p.perfil === "GESTOR")
        ? "GESTOR"
        : "COORDENADOR"
      : null;

    return {
      id: t.id,
      titulo: t.titulo,
      tipo: t.tipo,
      inicio: t.dataHora.toISOString(),
      fim: fimData.toISOString(),
      dia: diaSP(t.dataHora),
      horaInicio: horaSP(t.dataHora),
      horaFim: horaSP(fimData),
      duracaoMinutos: duracao,
      prioridade: t.prioridade,
      concluida: t.concluida,
      responsavelId: t.responsavelId,
      responsavelNome: t.responsavel.nome,
      participanteId: t.participanteId ?? null,
      participanteNome: t.participante?.nome ?? null,
      participanteCargo: cargoPart,
      leadId: t.lead?.id ?? null,
      leadNome: t.lead?.pessoa.nome ?? null,
      leadTelefone: t.lead?.pessoa.telefone ?? null,
      clienteNome: t.clienteNome ?? null,
      local: t.local ?? null,
      descricao: t.descricao ?? null,
      cor: (t.cor as CorAgenda | null) ?? null,
    };
  });

  return (
    <CalendarioGoogle
      perfil={perfil}
      base={base}
      usuarioAtualId={ctx.usuarioId}
      visao={visao}
      dia={dia}
      hoje={hoje}
      dias={dias}
      anterior={anterior}
      proximo={proximo}
      rotuloPeriodo={rotulo(visao, dia, dias)}
      eventos={eventos}
      blocosOcupados={blocosOcupados}
      participantes={participantes.map((p) => ({ id: p.id, nome: p.nome, cargo: p.cargo }))}
      leads={leads}
    />
  );
}
