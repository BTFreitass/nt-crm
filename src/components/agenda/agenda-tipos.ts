import type { CorAgenda } from "@/modules/leads/leads.schema";

export type VisaoAgenda = "dia" | "semana" | "mes" | "lista";

export type EventoAgenda = {
  id: string;
  titulo: string;
  tipo: "REUNIAO" | "VISITA" | "TAREFA" | "LIGACAO" | "WHATSAPP" | "EMAIL" | string;
  inicio: string; // ISO
  fim: string; // ISO
  dia: string; // AAAA-MM-DD (SP)
  horaInicio: string; // HH:MM (SP)
  horaFim: string; // HH:MM (SP)
  duracaoMinutos: number;
  prioridade: "BAIXA" | "MEDIA" | "ALTA";
  concluida: boolean;
  responsavelId: string;
  responsavelNome: string;
  participanteId: string | null;
  participanteNome: string | null;
  participanteCargo: "GESTOR" | "COORDENADOR" | null;
  leadId: string | null;
  leadNome: string | null;
  leadTelefone: string | null;
  clienteNome: string | null;
  local: string | null;
  descricao: string | null;
  cor: CorAgenda | null;
};

export type ParticipanteOpcaoUI = {
  id: string;
  nome: string;
  cargo: "GESTOR" | "COORDENADOR";
};

export type LeadOpcaoUI = {
  id: string;
  nome: string;
  telefone: string | null;
  empreendimento: string | null;
};

export type BlocoOcupadoUI = {
  id: string;
  usuarioId: string;
  usuarioNome: string;
  cargo: "GESTOR" | "COORDENADOR" | "EQUIPE";
  inicio: string;
  fim: string;
  dia: string;
  horaInicio: string;
  horaFim: string;
};

export const TIPOS_EVENTO_ROTULO: Record<string, string> = {
  REUNIAO: "Reunião",
  VISITA: "Visita",
  LIGACAO: "Ligação",
  WHATSAPP: "WhatsApp",
  EMAIL: "E-mail",
  TAREFA: "Tarefa",
};

export const DURACOES_OPCOES = [
  { minutos: 30, rotulo: "30 min" },
  { minutos: 45, rotulo: "45 min" },
  { minutos: 60, rotulo: "1 hora" },
  { minutos: 90, rotulo: "1h 30min" },
  { minutos: 120, rotulo: "2 horas" },
  { minutos: 180, rotulo: "3 horas" },
];

export const CORES_ESTILO: Record<
  CorAgenda,
  { rotulo: string; bg: string; borda: string; texto: string; bolinha: string }
> = {
  azul: {
    rotulo: "Azul",
    bg: "bg-blue-500/15 hover:bg-blue-500/20",
    borda: "border-l-blue-500 border-blue-500/30",
    texto: "text-blue-950 dark:text-blue-100",
    bolinha: "bg-blue-500",
  },
  verde: {
    rotulo: "Verde",
    bg: "bg-emerald-500/15 hover:bg-emerald-500/20",
    borda: "border-l-emerald-500 border-emerald-500/30",
    texto: "text-emerald-950 dark:text-emerald-100",
    bolinha: "bg-emerald-500",
  },
  roxo: {
    rotulo: "Roxo",
    bg: "bg-violet-500/15 hover:bg-violet-500/20",
    borda: "border-l-violet-500 border-violet-500/30",
    texto: "text-violet-950 dark:text-violet-100",
    bolinha: "bg-violet-500",
  },
  ambar: {
    rotulo: "Âmbar",
    bg: "bg-amber-500/15 hover:bg-amber-500/20",
    borda: "border-l-amber-500 border-amber-500/30",
    texto: "text-amber-950 dark:text-amber-100",
    bolinha: "bg-amber-500",
  },
  vermelho: {
    rotulo: "Vermelho",
    bg: "bg-rose-500/15 hover:bg-rose-500/20",
    borda: "border-l-rose-500 border-rose-500/30",
    texto: "text-rose-950 dark:text-rose-100",
    bolinha: "bg-rose-500",
  },
  rosa: {
    rotulo: "Rosa",
    bg: "bg-pink-500/15 hover:bg-pink-500/20",
    borda: "border-l-pink-500 border-pink-500/30",
    texto: "text-pink-950 dark:text-pink-100",
    bolinha: "bg-pink-500",
  },
  ciano: {
    rotulo: "Ciano",
    bg: "bg-teal-500/15 hover:bg-teal-500/20",
    borda: "border-l-teal-500 border-teal-500/30",
    texto: "text-teal-950 dark:text-teal-100",
    bolinha: "bg-teal-500",
  },
};

export function corPadraoEvento(tipo: string, cor?: CorAgenda | null): CorAgenda {
  if (cor && cor in CORES_ESTILO) return cor;
  switch (tipo) {
    case "REUNIAO":
      return "azul";
    case "VISITA":
      return "ciano";
    case "WHATSAPP":
      return "verde";
    case "LIGACAO":
      return "roxo";
    case "EMAIL":
      return "ambar";
    default:
      return "azul";
  }
}

export function horaParaMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function minutosParaHora(min: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function somarMinutosHora(hhmm: string, minutos: number): string {
  return minutosParaHora(horaParaMinutos(hhmm) + minutos);
}

/**
 * Encontra o próximo horário livre (em passos de 30 min, entre 08:00 e 20:00)
 * que não colide com nenhum intervalo ocupado.
 */
export function sugerirProximoHorarioLivre(
  horaDesejada: string,
  duracaoMinutos: number,
  ocupados: { horaInicio: string; horaFim: string }[],
): string | null {
  const faixas = ocupados.map((o) => ({
    ini: horaParaMinutos(o.horaInicio),
    fim: Math.max(horaParaMinutos(o.horaFim), horaParaMinutos(o.horaInicio) + 15),
  }));

  const inicioBusca = Math.max(8 * 60, Math.ceil(horaParaMinutos(horaDesejada) / 30) * 30);
  for (let cand = inicioBusca; cand + duracaoMinutos <= 21 * 60; cand += 30) {
    const candFim = cand + duracaoMinutos;
    const bate = faixas.some((f) => cand < f.fim && f.ini < candFim);
    if (!bate) return minutosParaHora(cand);
  }
  for (let cand = 8 * 60; cand < inicioBusca; cand += 30) {
    const candFim = cand + duracaoMinutos;
    const bate = faixas.some((f) => cand < f.fim && f.ini < candFim);
    if (!bate) return minutosParaHora(cand);
  }
  return null;
}

export type ItemGrade = {
  key: string;
  inicioMin: number;
  fimMin: number;
  tipoItem: "evento" | "ocupado";
  evento?: EventoAgenda;
  ocupado?: BlocoOcupadoUI;
};

export type ItemGradePosicionado = ItemGrade & {
  coluna: number;
  totalColunas: number;
};

/**
 * Posiciona eventos sobrepostos lado a lado (estilo Google Calendar) dentro de uma coluna de dia.
 */
export function calcularLayoutSobreposicao(itens: ItemGrade[]): ItemGradePosicionado[] {
  if (itens.length === 0) return [];
  const ordenados = [...itens].sort((a, b) => a.inicioMin - b.inicioMin || b.fimMin - a.fimMin);

  // Agrupa em clusters de sobreposição
  const resultado: ItemGradePosicionado[] = [];
  let cluster: ItemGrade[] = [];
  let clusterFim = -1;

  const processarCluster = (grupo: ItemGrade[]) => {
    const colunasFim: number[] = [];
    const alocados: { item: ItemGrade; col: number }[] = [];

    for (const item of grupo) {
      let colLivre = -1;
      for (let i = 0; i < colunasFim.length; i++) {
        if (colunasFim[i] <= item.inicioMin) {
          colLivre = i;
          break;
        }
      }
      if (colLivre === -1) {
        colLivre = colunasFim.length;
        colunasFim.push(item.fimMin);
      } else {
        colunasFim[colLivre] = item.fimMin;
      }
      alocados.push({ item, col: colLivre });
    }

    const totalColunas = Math.max(1, colunasFim.length);
    for (const { item, col } of alocados) {
      resultado.push({ ...item, coluna: col, totalColunas });
    }
  };

  for (const item of ordenados) {
    if (cluster.length === 0) {
      cluster = [item];
      clusterFim = item.fimMin;
    } else if (item.inicioMin < clusterFim) {
      cluster.push(item);
      clusterFim = Math.max(clusterFim, item.fimMin);
    } else {
      processarCluster(cluster);
      cluster = [item];
      clusterFim = item.fimMin;
    }
  }
  if (cluster.length > 0) processarCluster(cluster);
  return resultado;
}

export function fmtGoogleCalData(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}
