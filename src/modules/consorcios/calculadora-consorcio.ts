export type ModoAdesao = "PRIMEIRA" | "DILUIDA_2" | "DILUIDA_12" | "SEM_ADESAO";

export interface EntradaSimulacaoConsorcio {
  valorCarta: number;
  taxaAdmPct: number;
  taxaAdesaoPct: number;
  modoAdesao: ModoAdesao;
  fundoReservaPct: number;
  /** Padrão da planilha Virtus: 0.061% (0.00061) ao mês sobre o total com taxas. */
  seguroMensalPct: number;
  assembleiasRealizadas: number;
  prazoRestante: number;
  /** Percentual de redução antes da contemplação: 0, 25, 35 ou 50. */
  reducaoParcelaPct: number;
  /** Percentual de lance embutido: padrão 25%. */
  embutidoPct: number;
  /** Recurso próprio adicional ofertado no Lance Livre (R$). */
  lanceLivreProprio: number;
  /** Mês simulado para contemplação (ex.: 1, 5, 6, 10). */
  mesContemplacao: number;
}

export interface CenarioPosContemplacao {
  chave: "SORTEIO" | "FIXO_25" | "FIXO_50" | "LANCE_LIVRE" | "MAXIMO";
  nome: string;
  descricao: string;
  lanceTotal: number;
  lanceProprio: number;
  lanceEmbutido: number;
  parcelasRestantes: number;
  parcelaSemSeguro: number;
  parcelaComSeguro: number;
  saldoDevedorRestante: number;
}

export interface ResultadoSimulacaoConsorcio {
  valorCarta: number;
  embutidoValor: number;
  creditoLiberado: number;
  taxaTotalPct: number;
  totalTaxasReais: number;
  valorTotalComTaxas: number;
  seguroMensalReais: number;
  adesaoReais: number;
  parcelaBaseSemSeguro: number;
  parcelaBaseComSeguro: number;
  primeiraParcelaSemSeguro: number;
  primeiraParcelaComSeguro: number;
  demaisParcelasQtd: number;
  parcelasAteContemplacao: number;
  totalPagoAteContemplacao: number;
  parcelasAposContemplacao: number;
  cenarios: CenarioPosContemplacao[];
}

export const ADMINISTRADORAS_CONSORCIO = [
  "Consórcio Nacional Volkswagen (Veículos)",
  "Embracon",
  "Porto Seguro",
  "Caixa Consórcios",
  "Rodobens",
  "Ademicon",
  "Itaú Consórcios",
  "Bradesco Consórcios",
  "Santander",
  "HS Consórcios",
  "Outra",
] as const;

export const STATUS_CONSORCIO = [
  { codigo: "SIMULACAO", nome: "Simulação", cor: "#64748b" },
  { codigo: "PROPOSTA", nome: "Proposta enviada", cor: "#3b82f6" },
  { codigo: "ATIVO", nome: "Ativo (Assembleias)", cor: "#f59e0b" },
  { codigo: "CONTEMPLADO_SORTEIO", nome: "Contemplado (Sorteio)", cor: "#10b981" },
  { codigo: "CONTEMPLADO_LANCE", nome: "Contemplado (Lance)", cor: "#059669" },
  { codigo: "UTILIZADO", nome: "Carta utilizada", cor: "#7c3aed" },
  { codigo: "CANCELADO", nome: "Cancelado", cor: "#ef4444" },
] as const;

export interface PresetConsorcio {
  id: string;
  nome: string;
  detalhe: string;
  administradora: string;
  entrada: EntradaSimulacaoConsorcio;
}

/** Presets extraídos diretamente das 8 abas da planilha real da Virtus. */
export const PRESETS_CONSORCIO_VIRTUS: PresetConsorcio[] = [
  {
    id: "acesso-vantagem-60",
    nome: "Acesso Vantagem (60m · Red. 50%)",
    detalhe: "Carta R$ 60 mil · Taxa 18,5% · Adesão 0,5%",
    administradora: "Embracon",
    entrada: {
      valorCarta: 60_000,
      taxaAdmPct: 18.5,
      taxaAdesaoPct: 0.5,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 60,
      prazoRestante: 60,
      reducaoParcelaPct: 50,
      embutidoPct: 25,
      lanceLivreProprio: 15_000,
      mesContemplacao: 6,
    },
  },
  {
    id: "menor-taxa-60",
    nome: "Menor Taxa (60m · Red. 25%)",
    detalhe: "Carta R$ 50 mil · Taxa 12% · Adesão 1%",
    administradora: "Embracon",
    entrada: {
      valorCarta: 50_000,
      taxaAdmPct: 12,
      taxaAdesaoPct: 1,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 60,
      prazoRestante: 60,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 20_250,
      mesContemplacao: 1,
    },
  },
  {
    id: "menor-parcela-100",
    nome: "Menor Parcela (100m · Red. 50%)",
    detalhe: "Carta R$ 50 mil · Sem adesão · Reduzida 50%",
    administradora: "Embracon",
    entrada: {
      valorCarta: 50_000,
      taxaAdmPct: 22,
      taxaAdesaoPct: 0,
      modoAdesao: "SEM_ADESAO",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 20,
      prazoRestante: 100,
      reducaoParcelaPct: 50,
      embutidoPct: 25,
      lanceLivreProprio: 20_000,
      mesContemplacao: 5,
    },
  },
  {
    id: "reposicao-500k",
    nome: "Reposição 3.0 (36m · Red. 25%)",
    detalhe: "Carta R$ 500 mil · Taxa 12% · 40 ass. realizadas",
    administradora: "Embracon",
    entrada: {
      valorCarta: 500_000,
      taxaAdmPct: 12,
      taxaAdesaoPct: 1,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 40,
      prazoRestante: 36,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 0,
      mesContemplacao: 1,
    },
  },
  {
    id: "imovel-200-50red",
    nome: "Imóvel 50% Red. (200m)",
    detalhe: "Carta R$ 130 mil · Adesão diluída 1ª-12ª",
    administradora: "Embracon",
    entrada: {
      valorCarta: 130_000,
      taxaAdmPct: 24.8,
      taxaAdesaoPct: 1.2,
      modoAdesao: "DILUIDA_12",
      fundoReservaPct: 2,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 0,
      prazoRestante: 200,
      reducaoParcelaPct: 50,
      embutidoPct: 25,
      lanceLivreProprio: 32_500,
      mesContemplacao: 1,
    },
  },
  {
    id: "embracon-select",
    nome: "Embracon Select (150m · 1ª e 2ª)",
    detalhe: "Carta R$ 180 mil · Taxa 14% · Adesão 2% (1ª e 2ª)",
    administradora: "Embracon",
    entrada: {
      valorCarta: 180_000,
      taxaAdmPct: 14,
      taxaAdesaoPct: 2,
      modoAdesao: "DILUIDA_2",
      fundoReservaPct: 2,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 75,
      prazoRestante: 150,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 45_000,
      mesContemplacao: 2,
    },
  },
  {
    id: "acima-300k",
    nome: "Pesados / Acima R$ 300k (120m)",
    detalhe: "Carta R$ 450 mil · Taxa 11% · Red. 35%",
    administradora: "Embracon",
    entrada: {
      valorCarta: 450_000,
      taxaAdmPct: 11,
      taxaAdesaoPct: 1,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 1,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 0,
      prazoRestante: 120,
      reducaoParcelaPct: 35,
      embutidoPct: 35,
      lanceLivreProprio: 30_000,
      mesContemplacao: 10,
    },
  },
  {
    id: "sem-adesao-60",
    nome: "Sem Adesão / Normal (60m · Red. 25%)",
    detalhe: "Carta R$ 50 mil · Taxa 21% · 0% adesão",
    administradora: "Embracon",
    entrada: {
      valorCarta: 50_000,
      taxaAdmPct: 21,
      taxaAdesaoPct: 0,
      modoAdesao: "SEM_ADESAO",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 60,
      prazoRestante: 60,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 15_000,
      mesContemplacao: 6,
    },
  },
];

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Motor de cálculo fiel à planilha real de Consórcio da Virtus.
 * Calcula seguro mensal (0,061% sobre valor total com taxas), adesão (1ª ou diluída 1ª-12ª),
 * parcela reduzida antes da contemplação e os 5 cenários pós-contemplação.
 */
export function simularConsorcioVirtus(e: EntradaSimulacaoConsorcio): ResultadoSimulacaoConsorcio {
  const carta = Math.max(0, e.valorCarta);
  const prazo = Math.max(1, Math.round(e.prazoRestante));
  const taxaAdesaoEfetiva = e.modoAdesao === "SEM_ADESAO" ? 0 : Math.max(0, e.taxaAdesaoPct);
  const taxaTotalPct = Math.max(0, e.taxaAdmPct) + taxaAdesaoEfetiva + Math.max(0, e.fundoReservaPct);

  const totalTaxasReais = carta * (taxaTotalPct / 100);
  const valorTotalComTaxas = carta + totalTaxasReais;
  const seguroMensalReais = valorTotalComTaxas * (Math.max(0, e.seguroMensalPct) / 100);

  const embutidoPct = Math.min(50, Math.max(0, e.embutidoPct));
  const embutidoValor = carta * (embutidoPct / 100);
  const creditoLiberado = Math.max(0, carta - embutidoValor);

  // Adesão em reais
  const adesaoReais = carta * (taxaAdesaoEfetiva / 100);

  // Base da parcela reduzida (conforme planilha: reduz fundo comum + fundo reserva, mantém taxa adm integral)
  const reducao = Math.min(60, Math.max(0, e.reducaoParcelaPct)) / 100;
  const fatorReduzido = 1 - reducao;
  const totalBaseMensalSemAdesao =
    carta * fatorReduzido +
    carta * (Math.max(0, e.fundoReservaPct) / 100) * fatorReduzido +
    carta * (Math.max(0, e.taxaAdmPct) / 100);

  const parcelaBaseSemSeguro = totalBaseMensalSemAdesao / prazo;
  const parcelaBaseComSeguro = parcelaBaseSemSeguro + seguroMensalReais;

  const acrescimoPrimeira =
    e.modoAdesao === "PRIMEIRA"
      ? adesaoReais
      : e.modoAdesao === "DILUIDA_2"
        ? adesaoReais / 2
        : e.modoAdesao === "DILUIDA_12"
          ? adesaoReais / 12
          : 0;
  const primeiraParcelaSemSeguro = parcelaBaseSemSeguro + acrescimoPrimeira;
  const primeiraParcelaComSeguro = primeiraParcelaSemSeguro + seguroMensalReais;

  const mesCont = Math.min(prazo - 1, Math.max(1, Math.round(e.mesContemplacao)));
  // Conforme todas as abas da planilha: paga 1ª + (mesCont - 1) demais = mesCont parcelas até contemplação
  const parcelasAteContemplacao = mesCont;
  const parcelasAposContemplacao = Math.max(1, prazo - mesCont);

  // Total amortizado antes da contemplação (parcelas pagas + adesão proporcional)
  const adesaoPagaAteCont =
    e.modoAdesao === "PRIMEIRA"
      ? adesaoReais
      : e.modoAdesao === "DILUIDA_2"
        ? (adesaoReais / 2) * Math.min(2, mesCont)
        : e.modoAdesao === "DILUIDA_12"
          ? (adesaoReais / 12) * Math.min(12, mesCont)
          : 0;
  const totalPagoAteContemplacao = parcelaBaseSemSeguro * parcelasAteContemplacao + adesaoPagaAteCont;
  const saldoBasePosContemplacao = Math.max(0, valorTotalComTaxas - totalPagoAteContemplacao);

  // Monta os 5 cenários pós-contemplação (mesmos da planilha: Sorteio, Fixo 25%, Fixo 50%, LL, Máximo)
  const montarCenario = (
    chave: CenarioPosContemplacao["chave"],
    nome: string,
    descricao: string,
    lanceEmbutido: number,
    lanceProprio: number,
  ): CenarioPosContemplacao => {
    const lanceTotal = lanceEmbutido + lanceProprio;
    const saldoDevedorRestante = Math.max(0, saldoBasePosContemplacao - lanceTotal);
    const parcelaSemSeguro = saldoDevedorRestante / parcelasAposContemplacao;
    return {
      chave,
      nome,
      descricao,
      lanceTotal: r2(lanceTotal),
      lanceProprio: r2(lanceProprio),
      lanceEmbutido: r2(lanceEmbutido),
      parcelasRestantes: parcelasAposContemplacao,
      parcelaSemSeguro: r2(parcelaSemSeguro),
      parcelaComSeguro: r2(parcelaSemSeguro + seguroMensalReais),
      saldoDevedorRestante: r2(saldoDevedorRestante),
    };
  };

  const lanceFixo25 = embutidoValor;
  const lanceFixo50Proprio = embutidoValor;
  const lanceLivreProprio = Math.max(0, e.lanceLivreProprio);
  // Fórmula da planilha (Reposição 3.0 / Select): (prazoRestante - 1) * (100 / prazoTotalGrupo)
  const prazoTotalGrupo = Math.max(prazo, Math.max(0, Math.round(e.assembleiasRealizadas)) + prazo);
  const lanceMaxPct = Math.min(99, ((prazo - 1) * 100) / prazoTotalGrupo);
  const lanceMaxTotal = Math.min(saldoBasePosContemplacao, Math.max(embutidoValor, carta * (lanceMaxPct / 100)));
  const lanceMaxProprio = Math.max(0, lanceMaxTotal - embutidoValor);

  const cenarios: CenarioPosContemplacao[] = [
    montarCenario("SORTEIO", "Sorteio", "Sem oferta de lance (100% carta liberada)", 0, 0),
    montarCenario(
      "FIXO_25",
      `Fixo ${embutidoPct}% (Embutido)`,
      "Usa apenas o lance embutido da própria carta (R$ 0 do bolso)",
      lanceFixo25,
      0,
    ),
    montarCenario(
      "FIXO_50",
      `Fixo ${embutidoPct * 2}% (${embutidoPct}% Emb. + ${embutidoPct}% Próprio)`,
      `Combina lance embutido com ${embutidoPct}% de recurso próprio`,
      embutidoValor,
      lanceFixo50Proprio,
    ),
    montarCenario(
      "LANCE_LIVRE",
      "Lance Livre (LL)",
      "Embutido + valor de recurso próprio escolhido pelo cliente",
      embutidoValor,
      lanceLivreProprio,
    ),
    montarCenario(
      "MAXIMO",
      "Lance Máximo",
      `Teto do grupo (${lanceMaxPct.toFixed(1)}% da carta) · alta chance de contemplação`,
      embutidoValor,
      lanceMaxProprio,
    ),
  ];

  const parcelasComAdesaoQtd =
    e.modoAdesao === "DILUIDA_12" ? 12 : e.modoAdesao === "DILUIDA_2" ? 2 : e.modoAdesao === "PRIMEIRA" ? 1 : 0;

  return {
    valorCarta: r2(carta),
    embutidoValor: r2(embutidoValor),
    creditoLiberado: r2(creditoLiberado),
    taxaTotalPct: r2(taxaTotalPct),
    totalTaxasReais: r2(totalTaxasReais),
    valorTotalComTaxas: r2(valorTotalComTaxas),
    seguroMensalReais: r2(seguroMensalReais),
    adesaoReais: r2(adesaoReais),
    parcelaBaseSemSeguro: r2(parcelaBaseSemSeguro),
    parcelaBaseComSeguro: r2(parcelaBaseComSeguro),
    primeiraParcelaSemSeguro: r2(primeiraParcelaSemSeguro),
    primeiraParcelaComSeguro: r2(primeiraParcelaComSeguro),
    demaisParcelasQtd: Math.max(0, prazo - parcelasComAdesaoQtd),
    parcelasAteContemplacao,
    totalPagoAteContemplacao: r2(totalPagoAteContemplacao),
    parcelasAposContemplacao,
    cenarios,
  };
}
