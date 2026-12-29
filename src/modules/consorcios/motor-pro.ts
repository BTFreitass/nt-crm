/**
 * Motor matemático avançado do Consórcio Pro (3 modos: Novo, Contemplado, Estruturada),
 * tabela mês a mês com reajuste anual INCC/IPCA, 4 comparativos financeiros e Oferta Tripla.
 * 100% puro (roda no servidor e no navegador).
 */

import type { ModoAdesao } from "./calculadora-consorcio";

export type ModoSimulacao = "NOVO" | "CONTEMPLADO" | "ESTRUTURADA";
export type TipoBemConsorcio = "IMOVEL" | "VEICULO" | "PESADOS" | "AGRICOLA" | "SERVICOS";
export type TipoContemplacao = "SORTEIO" | "LANCE_FIXO" | "LANCE_LIVRE" | "LANCE_LIMITADO";
export type EstrategiaPosLance = "REDUZIR_PARCELA" | "REDUZIR_PRAZO" | "REDUZIR_CREDITO";
export type ModoApresentacao = "PASSO_A_PASSO" | "PAGINA_UNICA";
export type TipoOfertaFinal = "TRIPLA" | "UNICA";

export const ADMINISTRADORAS_CONSORCIO = [
  { nome: "Consórcio Embracon (Imóvel)", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 22, fundoReserva: 3, adesao: 0, seguro: 0.061, redutor: 50, embutidoMax: 25, prazoPadrao: 200 },
  { nome: "Consórcio Nacional Volkswagen (Veículos)", tipoBemPadrao: "VEICULO" as TipoBemConsorcio, taxaAdm: 18.5, fundoReserva: 3, adesao: 0.5, seguro: 0.061, redutor: 50, embutidoMax: 25, prazoPadrao: 120 },
  { nome: "Ademicon", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 21, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 50, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Porto Bank", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 19, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 50, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Rodobens", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 18, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 40, embutidoMax: 25, prazoPadrao: 180 },
  { nome: "Bradesco Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 17.5, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 30, embutidoMax: 25, prazoPadrao: 200 },
  { nome: "Itaú Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 18, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 30, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Santander Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 18.5, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 40, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Caixa Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 16, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 30, embutidoMax: 25, prazoPadrao: 200 },
  { nome: "BB Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 17, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 30, embutidoMax: 25, prazoPadrao: 200 },
  { nome: "HS Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 20, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 50, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Sicoob Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 15.5, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 30, embutidoMax: 25, prazoPadrao: 180 },
  { nome: "Sicredi Consórcios", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 16, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 30, embutidoMax: 25, prazoPadrao: 180 },
  { nome: "Servopa", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 19, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 50, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Canopus", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 19.5, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 50, embutidoMax: 30, prazoPadrao: 200 },
  { nome: "Bancorbrás", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 18, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 40, embutidoMax: 25, prazoPadrao: 180 },
  { nome: "Mycon", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 11.99, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 25, embutidoMax: 25, prazoPadrao: 180 },
  { nome: "Outra administradora", tipoBemPadrao: "IMOVEL" as TipoBemConsorcio, taxaAdm: 18, fundoReserva: 2, adesao: 0, seguro: 0.055, redutor: 50, embutidoMax: 25, prazoPadrao: 180 },
] as const;

export const TIPOS_BEM_CONSORCIO: Record<TipoBemConsorcio, string> = {
  IMOVEL: "Imóvel",
  VEICULO: "Veículo / Moto",
  PESADOS: "Veículo Pesado",
  AGRICOLA: "Máquina Agrícola",
  SERVICOS: "Serviços",
};

export interface CartaContempladaInput {
  id: string;
  administradora: string;
  valorCredito: number;
  valorAgio: number;
  taxaTransferencia: number;
  prazoRestante: number;
  parcelaAtual: number;
  seguroMensal: number;
}

export interface GrupoEstruturadoInput {
  id: string;
  administradora: string;
  codigoGrupo: string;
  valorCredito: number;
  qtdCotas: number;
  prazoMeses: number;
  taxaAdmPct: number;
  fundoReservaPct: number;
  redutorParcelaPct: number;
  embutidoPct: number;
}

export interface KpiCredibilidadeInput {
  valor: string;
  unidade: string;
  label: string;
}

export interface SlideExtraApresentacao {
  id: string;
  titulo: string;
  subtitulo?: string;
  conteudo: string;
  destaque?: string;
  imagemUrl?: string;
  posicao: "APOS_CREDIBILIDADE" | "APOS_OPERACAO" | "ANTES_PROPOSTA";
}

export const KPIS_CREDIBILIDADE_PADRAO: KpiCredibilidadeInput[] = [
  { valor: "4+", unidade: "anos", label: "de experiência no mercado" },
  { valor: "1.950", unidade: "+", label: "clientes atendidos" },
  { valor: "R$ 45", unidade: "M+", label: "em créditos contemplados" },
  { valor: "98", unidade: "%", label: "de satisfação dos clientes" },
  { valor: "Embracon", unidade: "& VW", label: "parceiras oficiais autorizadas" },
  { valor: "850", unidade: "+", label: "contemplações realizadas" },
];

export interface ParametrosSimulacaoPro {
  modo: ModoSimulacao;
  tipoBem: TipoBemConsorcio;
  administradora: string;
  valorCredito: number;
  qtdCotas: number;
  prazoMeses: number;
  assembleiasRealizadas: number;
  mesContemplacao: number;
  correcaoAnualPct: number;
  periodoReajusteMeses: number;
  taxaAdesaoPct: number;
  modoAdesao?: ModoAdesao;
  taxaAdmPct: number;
  fundoReservaPct: number;
  seguroMensalPct: number;
  redutorParcelaPct: number;
  tipoContemplacao: TipoContemplacao;
  lanceEmbutidoPct: number;
  lanceProprioPct: number;
  estrategiaPosLance: EstrategiaPosLance;
  cartasContempladas: CartaContempladaInput[];
  gruposEstruturados: GrupoEstruturadoInput[];
  modoApresentacao: ModoApresentacao;
  ofertaFinal: TipoOfertaFinal;
  mostrarEducativo: boolean;
  mostrarModalBoasVindas?: boolean;
  mostrarCredibilidade?: boolean;
  mostrarLinhaDoTempo?: boolean;
  mostrarTabelaGrafico?: boolean;
  corApresentacao?: string;
  taglineConsultor?: string;
  fraseCapa?: string;
  fraseCredibilidade?: string;
  kpisCredibilidade?: KpiCredibilidadeInput[];
  slidesExtras?: SlideExtraApresentacao[];
  comparativos: {
    financiamento: boolean;
    compraAVista: boolean;
    vendaCarta: boolean;
    patrimonial: boolean;
    quitacaoFinanciamento?: boolean;
    alugarMaisConsorcio?: boolean;
  };
  financiamentoJurosAa: number;
  financiamentoEntradaPct: number;
  financiamentoPrazoMeses: number;
  rendaFixaAa: number;
  agioVendaPct: number;
  aluguelMensalPct: number;
  valorizacaoAnualImovelPct: number;
  custosImovelPctAluguel: number;
}

export const PARAMETROS_PRO_PADRAO: ParametrosSimulacaoPro = {
  modo: "NOVO",
  tipoBem: "IMOVEL",
  administradora: "Consórcio Embracon (Imóvel)",
  valorCredito: 300_000,
  qtdCotas: 1,
  prazoMeses: 200,
  assembleiasRealizadas: 0,
  mesContemplacao: 12,
  correcaoAnualPct: 6,
  periodoReajusteMeses: 12,
  taxaAdesaoPct: 0,
  modoAdesao: "PRIMEIRA",
  taxaAdmPct: 22,
  fundoReservaPct: 3,
  seguroMensalPct: 0.061,
  redutorParcelaPct: 50,
  tipoContemplacao: "LANCE_LIVRE",
  lanceEmbutidoPct: 25,
  lanceProprioPct: 15,
  estrategiaPosLance: "REDUZIR_PARCELA",
  cartasContempladas: [
    {
      id: "carta-1",
      administradora: "Ademicon",
      valorCredito: 300_000,
      valorAgio: 85_000,
      taxaTransferencia: 1_500,
      prazoRestante: 140,
      parcelaAtual: 2_150,
      seguroMensal: 120,
    },
  ],
  gruposEstruturados: [
    {
      id: "grp-1",
      administradora: "Ademicon",
      codigoGrupo: "G-1040",
      valorCredito: 200_000,
      qtdCotas: 1,
      prazoMeses: 200,
      taxaAdmPct: 21,
      fundoReservaPct: 2,
      redutorParcelaPct: 50,
      embutidoPct: 25,
    },
    {
      id: "grp-2",
      administradora: "Porto Bank",
      codigoGrupo: "G-2088",
      valorCredito: 150_000,
      qtdCotas: 1,
      prazoMeses: 200,
      taxaAdmPct: 19,
      fundoReservaPct: 2,
      redutorParcelaPct: 50,
      embutidoPct: 30,
    },
  ],
  modoApresentacao: "PASSO_A_PASSO",
  ofertaFinal: "TRIPLA",
  mostrarEducativo: true,
  mostrarModalBoasVindas: true,
  mostrarCredibilidade: true,
  mostrarLinhaDoTempo: true,
  mostrarTabelaGrafico: true,
  corApresentacao: "#CFA456",
  taglineConsultor: "Focado em planejamento patrimonial",
  fraseCapa: "Vamos iniciar sua simulação personalizada de consórcio.",
  fraseCredibilidade: "Seu próximo grande passo começa aqui.",
  kpisCredibilidade: KPIS_CREDIBILIDADE_PADRAO,
  slidesExtras: [],
  comparativos: {
    financiamento: true,
    compraAVista: true,
    vendaCarta: true,
    patrimonial: true,
    quitacaoFinanciamento: false,
    alugarMaisConsorcio: false,
  },
  financiamentoJurosAa: 10.99,
  financiamentoEntradaPct: 20,
  financiamentoPrazoMeses: 360,
  rendaFixaAa: 11.5,
  agioVendaPct: 28,
  aluguelMensalPct: 0.65,
  valorizacaoAnualImovelPct: 6,
  custosImovelPctAluguel: 15,
};

export interface LinhaTabelaMensal {
  mes: number;
  parcela: number;
  embutido: number;
  creditoAtualizado: number;
  reajusteAplicado: boolean;
  contempladoNesteMes: boolean;
  totalPagoAcumulado: number;
  parcelaSemIncc: number;
  totalPagoSemIncc: number;
  saldoDevedor: number;
}

export interface ResultadoSimulacaoPro {
  creditoTotal: number;
  creditoLiquido: number;
  parcelaInicial: number;
  parcelaPosContemplacao: number;
  modoAdesao: ModoAdesao;
  adesaoValor: number;
  adesaoDiluida2Mensal: number;
  adesaoDiluidaMensal: number;
  parcelaBaseReduzida: number;
  parcelaDiluida2: number;
  parcelaDiluida12: number;
  parcelaAdesaoCheia: number;
  taxaTotalPct: number;
  jurosTaxasValor: number;
  seguroMensal: number;
  parcelaBaseReduzidaSemSeguro: number;
  parcelaDiluida2SemSeguro: number;
  parcelaDiluida12SemSeguro: number;
  parcelaAdesaoCheiaSemSeguro: number;
  parcelaPosContemplacaoSemSeguro: number;
  mesesDiluida12: number;
  mesesAposDiluida12: number;
  prazoEfetivo: number;
  totalPago: number;
  totalPagoComIncc: number;
  totalReajusteIncc: number;
  totalTaxas: number;
  lanceEmbutidoValor: number;
  lanceProprioValor: number;
  lanceTotalValor: number;
  lanceTotalPct: number;
  cetAnualEstimado: number;
  tabelaMensal: LinhaTabelaMensal[];
  comparativos: {
    financiamento: {
      valorFinanciado: number;
      entrada: number;
      priceParcela: number;
      priceTotalPago: number;
      priceJuros: number;
      economiaPrice: number;
      sacPrimeiraParcela: number;
      sacUltimaParcela: number;
      sacTotalPago: number;
      sacJuros: number;
      economiaSac: number;
      rendimentoEntradaRendaFixa: number;
    };
    compraAVista: {
      capitalInicial: number;
      patrimonioSeInvestido: number;
      rendimentoLiquido: number;
      vantagemConsorcio: number;
    };
    vendaCarta: {
      totalInvestidoAteContemplacao: number;
      valorVendaCarta: number;
      lucroLiquido: number;
      roiPct: number;
      tirMensalPct: number;
      valorEmRendaFixaMesmoAporte: number;
      diferencaSobreRendaFixa: number;
    };
    patrimonial: {
      aluguelMensalBruto: number;
      despesasMensais: number;
      aluguelMensalLiquido: number;
      parcelaPos: number;
      fluxoMensalLiquido: number;
      valorImovel10Anos: number;
      patrimonioLiquido10Anos: number;
      paybackMeses: number;
    };
  };
  ofertaTripla: Array<{
    nivel: "Essencial" | "Recomendado" | "Investidor";
    fator: number;
    creditoTotal: number;
    creditoLiquido: number;
    parcelaInicial: number;
    parcelaDiluida12: number;
    parcelaBaseReduzida: number;
    parcelaPos: number;
  }>;
}

const r2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

export function normalizarParametrosPro(raw: unknown): ParametrosSimulacaoPro {
  if (!raw || typeof raw !== "object") return { ...PARAMETROS_PRO_PADRAO };
  const obj = raw as Partial<ParametrosSimulacaoPro>;
  return {
    ...PARAMETROS_PRO_PADRAO,
    ...obj,
    modoAdesao:
      obj.modoAdesao === "DILUIDA_2" ||
      obj.modoAdesao === "DILUIDA_12" ||
      obj.modoAdesao === "SEM_ADESAO" ||
      obj.modoAdesao === "PRIMEIRA"
        ? obj.modoAdesao
        : PARAMETROS_PRO_PADRAO.modoAdesao,
    comparativos: {
      ...PARAMETROS_PRO_PADRAO.comparativos,
      ...(obj.comparativos ?? {}),
    },
    cartasContempladas:
      Array.isArray(obj.cartasContempladas) && obj.cartasContempladas.length > 0
        ? obj.cartasContempladas
        : PARAMETROS_PRO_PADRAO.cartasContempladas,
    gruposEstruturados:
      Array.isArray(obj.gruposEstruturados) && obj.gruposEstruturados.length > 0
        ? obj.gruposEstruturados
        : PARAMETROS_PRO_PADRAO.gruposEstruturados,
  };
}

export function calcularSimulacaoPro(input: ParametrosSimulacaoPro): ResultadoSimulacaoPro {
  const p = normalizarParametrosPro(input);

  // Calcula base conforme o modo (NOVO, CONTEMPLADO ou ESTRUTURADA)
  let creditoTotal = Math.max(10_000, p.valorCredito * Math.max(1, p.qtdCotas));
  let prazoBase = Math.max(12, Math.min(360, Math.round(p.prazoMeses - p.assembleiasRealizadas)));
  let taxaAdmPct = Math.max(0, p.taxaAdmPct);
  let fundoReservaPct = Math.max(0, p.fundoReservaPct);
  let redutorPct = Math.max(0, Math.min(70, p.redutorParcelaPct));
  let embutidoPct = p.tipoContemplacao === "SORTEIO" ? 0 : Math.max(0, Math.min(50, p.lanceEmbutidoPct));
  let proprioPct = p.tipoContemplacao === "SORTEIO" ? 0 : Math.max(0, Math.min(80, p.lanceProprioPct));
  let mesContemplacao = Math.max(1, Math.min(prazoBase, Math.round(p.mesContemplacao)));
  let entradaExtraContemplado = 0;
  let parcelaContempladoFixa = 0;

  if (p.modo === "CONTEMPLADO") {
    const cartas = p.cartasContempladas;
    creditoTotal = Math.max(10_000, cartas.reduce((acc, c) => acc + Math.max(0, c.valorCredito), 0));
    prazoBase = Math.max(12, Math.round(Math.max(...cartas.map((c) => c.prazoRestante), 12)));
    entradaExtraContemplado = cartas.reduce((acc, c) => acc + Math.max(0, c.valorAgio) + Math.max(0, c.taxaTransferencia), 0);
    parcelaContempladoFixa = cartas.reduce((acc, c) => acc + Math.max(0, c.parcelaAtual) + Math.max(0, c.seguroMensal), 0);
    embutidoPct = 0;
    proprioPct = 0;
    mesContemplacao = 1;
    redutorPct = 0;
  } else if (p.modo === "ESTRUTURADA") {
    const grupos = p.gruposEstruturados;
    const somaCredito = grupos.reduce((acc, g) => acc + Math.max(0, g.valorCredito) * Math.max(1, g.qtdCotas), 0);
    creditoTotal = Math.max(10_000, somaCredito);
    prazoBase = Math.max(12, Math.round(Math.max(...grupos.map((g) => g.prazoMeses), 12)));
    taxaAdmPct =
      grupos.reduce((acc, g) => acc + g.taxaAdmPct * g.valorCredito * Math.max(1, g.qtdCotas), 0) / creditoTotal;
    fundoReservaPct =
      grupos.reduce((acc, g) => acc + g.fundoReservaPct * g.valorCredito * Math.max(1, g.qtdCotas), 0) / creditoTotal;
    redutorPct =
      grupos.reduce((acc, g) => acc + g.redutorParcelaPct * g.valorCredito * Math.max(1, g.qtdCotas), 0) / creditoTotal;
    embutidoPct =
      grupos.reduce((acc, g) => acc + g.embutidoPct * g.valorCredito * Math.max(1, g.qtdCotas), 0) / creditoTotal;
    mesContemplacao = Math.max(1, Math.min(prazoBase, Math.round(p.mesContemplacao)));
  }

  const modoAdesao: ModoAdesao =
    p.modo === "CONTEMPLADO"
      ? "SEM_ADESAO"
      : p.modoAdesao === "DILUIDA_2" || p.modoAdesao === "DILUIDA_12" || p.modoAdesao === "SEM_ADESAO"
        ? p.modoAdesao
        : "PRIMEIRA";
  const taxaAdesaoEfetiva = modoAdesao === "SEM_ADESAO" ? 0 : Math.max(0, p.taxaAdesaoPct);
  const taxaTotalPct = p.modo === "CONTEMPLADO" ? 0 : taxaAdmPct + fundoReservaPct + taxaAdesaoEfetiva;
  const jurosTaxasValor = creditoTotal * (taxaTotalPct / 100);
  const valorTotalComTaxas = creditoTotal + jurosTaxasValor;
  const adesaoValor = p.modo === "CONTEMPLADO" ? 0 : creditoTotal * (taxaAdesaoEfetiva / 100);
  const adesaoDiluida2Mensal = adesaoValor / 2;
  const adesaoDiluidaMensal = adesaoValor / 12;
  const seguroMensalBase =
    p.modo === "CONTEMPLADO" ? 0 : valorTotalComTaxas * (Math.max(0, p.seguroMensalPct) / 100);

  const lanceEmbutidoValor = creditoTotal * (embutidoPct / 100);
  const lanceProprioValor = p.modo === "CONTEMPLADO" ? entradaExtraContemplado : creditoTotal * (proprioPct / 100);
  const lanceTotalValor = lanceEmbutidoValor + lanceProprioValor;
  const lanceTotalPct = creditoTotal > 0 ? (lanceTotalValor / creditoTotal) * 100 : 0;

  let creditoLiquido = Math.max(0, creditoTotal - lanceEmbutidoValor);
  if (p.modo !== "CONTEMPLADO" && p.estrategiaPosLance === "REDUZIR_CREDITO" && redutorPct > 0) {
    creditoLiquido = Math.max(0, creditoLiquido * (1 - redutorPct / 100));
  }

  // Simulação mês a mês com reajuste anual (INCC/IPCA)
  const reajustePeriodo = Math.max(3, Math.round(p.periodoReajusteMeses || 12));
  const taxaReajuste = Math.max(0, p.correcaoAnualPct) / 100;
  const fatorReajustePeriodo = Math.pow(1 + taxaReajuste, reajustePeriodo / 12);

  let creditoAtual = creditoTotal;
  let saldoDevedor = p.modo === "CONTEMPLADO" ? parcelaContempladoFixa * prazoBase : valorTotalComTaxas;
  let parcelaBaseCheia = p.modo === "CONTEMPLADO" ? parcelaContempladoFixa : saldoDevedor / prazoBase;
  const fatorReduzido = 1 - redutorPct / 100;
  const parcelaBaseReduzidaSemSeguro =
    p.modo === "CONTEMPLADO"
      ? parcelaContempladoFixa
      : (creditoTotal * fatorReduzido +
          creditoTotal * (fundoReservaPct / 100) * fatorReduzido +
          creditoTotal * (taxaAdmPct / 100)) /
        prazoBase;
  let parcelaBaseReduzidaSemSeguroAtual = parcelaBaseReduzidaSemSeguro;
  const parcelaBaseReduzida = parcelaBaseReduzidaSemSeguro + seguroMensalBase;
  const parcelaDiluida2SemSeguro =
    p.modo === "CONTEMPLADO" ? parcelaContempladoFixa : parcelaBaseReduzidaSemSeguro + adesaoDiluida2Mensal;
  const parcelaDiluida2 = parcelaDiluida2SemSeguro + seguroMensalBase;
  const parcelaDiluida12SemSeguro =
    p.modo === "CONTEMPLADO" ? parcelaContempladoFixa : parcelaBaseReduzidaSemSeguro + adesaoDiluidaMensal;
  const parcelaDiluida12 = parcelaDiluida12SemSeguro + seguroMensalBase;
  const parcelaAdesaoCheiaSemSeguro =
    p.modo === "CONTEMPLADO" ? parcelaContempladoFixa : parcelaBaseReduzidaSemSeguro + adesaoValor;
  const parcelaAdesaoCheia = parcelaAdesaoCheiaSemSeguro + seguroMensalBase;
  const mesesDiluida12 = Math.min(12, prazoBase);
  const mesesAposDiluida12 = Math.max(0, prazoBase - mesesDiluida12);
  let parcelaInicial =
    p.modo === "CONTEMPLADO"
      ? parcelaContempladoFixa
      : modoAdesao === "DILUIDA_12"
        ? parcelaDiluida12
        : modoAdesao === "DILUIDA_2"
          ? parcelaDiluida2
          : modoAdesao === "PRIMEIRA"
            ? parcelaAdesaoCheia
            : parcelaBaseReduzida;
  let parcelaPosContemplacao = parcelaInicial;
  let parcelaPosContemplacaoSemSeguro = parcelaInicial - seguroMensalBase;
  let prazoEfetivo = prazoBase;
  let totalPagoAcumulado = p.modo === "CONTEMPLADO" ? entradaExtraContemplado : 0;
  let totalPagoSemInccAcumulado = p.modo === "CONTEMPLADO" ? entradaExtraContemplado : 0;
  let fatorAcumuladoIncc = 1;
  let jaContemplou = false;

  const tabelaMensal: LinhaTabelaMensal[] = [];

  for (let mes = 1; mes <= prazoEfetivo; mes++) {
    const reajusteAplicado = mes > 1 && (mes - 1) % reajustePeriodo === 0 && taxaReajuste > 0;
    if (reajusteAplicado) {
      creditoAtual *= fatorReajustePeriodo;
      saldoDevedor *= fatorReajustePeriodo;
      parcelaBaseCheia *= fatorReajustePeriodo;
      parcelaBaseReduzidaSemSeguroAtual *= fatorReajustePeriodo;
      fatorAcumuladoIncc *= fatorReajustePeriodo;
    }

    const contempladoNesteMes = mes === mesContemplacao;
    let embutidoMes = 0;

    const mesesRestantesAgora = Math.max(1, prazoEfetivo - mes + 1);
    const parcelaSemSeguro =
      p.modo === "CONTEMPLADO"
        ? parcelaBaseCheia
        : !jaContemplou
          ? parcelaBaseReduzidaSemSeguroAtual
          : saldoDevedor / mesesRestantesAgora;

    const acrescimoAdesaoMes =
      p.modo === "CONTEMPLADO" || jaContemplou || modoAdesao === "SEM_ADESAO"
        ? 0
        : modoAdesao === "DILUIDA_12"
          ? mes <= 12
            ? adesaoDiluidaMensal
            : 0
          : modoAdesao === "DILUIDA_2"
            ? mes <= 2
              ? adesaoDiluida2Mensal
              : 0
            : mes === 1
              ? adesaoValor
              : 0;
    const amortizacaoMes = parcelaSemSeguro + acrescimoAdesaoMes;
    const parcelaMes = amortizacaoMes + (p.modo === "CONTEMPLADO" ? 0 : seguroMensalBase);

    if (mes === 1) parcelaInicial = parcelaMes;
    saldoDevedor = Math.max(0, saldoDevedor - amortizacaoMes);
    totalPagoAcumulado += parcelaMes;
    const amortizacaoSemIncc =
      p.modo === "CONTEMPLADO" ? amortizacaoMes : parcelaSemSeguro / fatorAcumuladoIncc + acrescimoAdesaoMes;
    const parcelaMesSemIncc = amortizacaoSemIncc + (p.modo === "CONTEMPLADO" ? 0 : seguroMensalBase);
    totalPagoSemInccAcumulado += parcelaMesSemIncc;

    if (contempladoNesteMes && !jaContemplou) {
      jaContemplou = true;
      if (p.modo !== "CONTEMPLADO") {
        const embutidoAtual = creditoAtual * (embutidoPct / 100);
        const proprioAtual = creditoAtual * (proprioPct / 100);
        const embutidoEfetivo = Math.min(embutidoAtual, saldoDevedor);
        const proprioEfetivo = Math.min(proprioAtual, Math.max(0, saldoDevedor - embutidoEfetivo));
        embutidoMes = embutidoEfetivo;
        totalPagoAcumulado += proprioEfetivo;
        totalPagoSemInccAcumulado += proprioEfetivo / fatorAcumuladoIncc;
        saldoDevedor = Math.max(0, saldoDevedor - (embutidoEfetivo + proprioEfetivo));

        const mesesRestantesPos = Math.max(1, prazoEfetivo - mes);
        if (saldoDevedor <= 0.01) {
          prazoEfetivo = mes;
          parcelaPosContemplacaoSemSeguro = 0;
          parcelaPosContemplacao = 0;
        } else if (mes < prazoEfetivo) {
          if (p.estrategiaPosLance === "REDUZIR_PRAZO" && parcelaBaseCheia > 0) {
            const novosRestantes = Math.max(1, Math.ceil(saldoDevedor / parcelaBaseCheia));
            prazoEfetivo = mes + novosRestantes;
          } else {
            parcelaBaseCheia = saldoDevedor / mesesRestantesPos;
          }
          parcelaPosContemplacaoSemSeguro = parcelaBaseCheia;
          parcelaPosContemplacao = parcelaBaseCheia + seguroMensalBase;
        } else {
          parcelaPosContemplacaoSemSeguro = amortizacaoMes;
          parcelaPosContemplacao = parcelaMes;
        }
      } else {
        parcelaPosContemplacaoSemSeguro = parcelaContempladoFixa;
        parcelaPosContemplacao = parcelaContempladoFixa;
      }
    }

    tabelaMensal.push({
      mes,
      parcela: r2(parcelaMes),
      embutido: r2(embutidoMes),
      creditoAtualizado: r2(creditoAtual),
      reajusteAplicado,
      contempladoNesteMes,
      totalPagoAcumulado: r2(totalPagoAcumulado),
      parcelaSemIncc: r2(parcelaMesSemIncc),
      totalPagoSemIncc: r2(totalPagoSemInccAcumulado),
      saldoDevedor: r2(saldoDevedor),
    });
  }

  const totalPagoSemIncc =
    p.modo === "CONTEMPLADO"
      ? entradaExtraContemplado + parcelaContempladoFixa * prazoEfetivo
      : Math.max(0, valorTotalComTaxas - lanceEmbutidoValor) + seguroMensalBase * prazoEfetivo;
  const totalPago = r2(totalPagoSemIncc);
  const totalPagoComIncc = r2(taxaReajuste > 0 ? Math.max(totalPagoSemIncc, totalPagoAcumulado) : totalPagoSemIncc);
  const totalReajusteIncc = r2(Math.max(0, totalPagoComIncc - totalPago));
  const totalTaxas = r2(Math.max(0, totalPago - creditoLiquido));
  const anosEfetivos = Math.max(1, prazoEfetivo / 12);
  const cetAnualEstimado = r2(creditoLiquido > 0 ? ((totalPago / creditoLiquido - 1) / anosEfetivos) * 100 : 0);

  // ── Comparativo 1: Financiamento Imobiliário (PRICE e SAC) ──
  const entradaFin = creditoLiquido * (Math.max(0, Math.min(80, p.financiamentoEntradaPct)) / 100);
  const valorFinanciado = Math.max(0, creditoLiquido - entradaFin);
  const nFin = Math.max(12, Math.round(p.financiamentoPrazoMeses || 360));
  const iMesFin = Math.pow(1 + Math.max(0.01, p.financiamentoJurosAa) / 100, 1 / 12) - 1;

  const priceParcela =
    valorFinanciado > 0 ? (valorFinanciado * iMesFin) / (1 - Math.pow(1 + iMesFin, -nFin)) : 0;
  const priceTotalPago = entradaFin + priceParcela * nFin;
  const priceJuros = Math.max(0, priceTotalPago - creditoLiquido);

  const amortSac = valorFinanciado / nFin;
  const sacPrimeiraParcela = amortSac + valorFinanciado * iMesFin;
  const sacUltimaParcela = amortSac + amortSac * iMesFin;
  const sacJuros = ((nFin + 1) / 2) * valorFinanciado * iMesFin;
  const sacTotalPago = entradaFin + valorFinanciado + sacJuros;

  const iMesRf = Math.pow(1 + Math.max(0.01, p.rendaFixaAa) / 100, 1 / 12) - 1;
  const rendimentoEntradaRendaFixa = entradaFin * (Math.pow(1 + iMesRf, Math.min(nFin, prazoEfetivo)) - 1);

  // ── Comparativo 2: Compra à Vista vs Renda Fixa ──
  const capitalInicial = creditoLiquido;
  const patrimonioSeInvestido = capitalInicial * Math.pow(1 + iMesRf, prazoEfetivo);
  const rendimentoLiquido = (patrimonioSeInvestido - capitalInicial) * 0.85; // IR 15% renda fixa longo prazo
  const vantagemConsorcio = rendimentoLiquido - totalTaxas;

  // ── Comparativo 3: Venda da Carta Contemplada (Ágio) vs Renda Fixa ──
  const linhaContemplacao = tabelaMensal[Math.min(mesContemplacao - 1, tabelaMensal.length - 1)];
  const totalInvestidoAteContemplacao = Math.max(1, linhaContemplacao?.totalPagoAcumulado ?? parcelaInicial * mesContemplacao);
  const valorVendaCarta = creditoLiquido * (Math.max(5, p.agioVendaPct) / 100);
  const lucroLiquido = valorVendaCarta - totalInvestidoAteContemplacao;
  const roiPct = (lucroLiquido / totalInvestidoAteContemplacao) * 100;
  const tirMensalPct =
    valorVendaCarta > 0
      ? (Math.pow(valorVendaCarta / totalInvestidoAteContemplacao, 1 / Math.max(1, mesContemplacao)) - 1) * 100
      : 0;
  const aporteMedio = totalInvestidoAteContemplacao / Math.max(1, mesContemplacao);
  const valorEmRendaFixaMesmoAporte =
    iMesRf > 0 ? aporteMedio * ((Math.pow(1 + iMesRf, mesContemplacao) - 1) / iMesRf) : totalInvestidoAteContemplacao;

  // ── Comparativo 4: Análise Patrimonial (Aluguel + Valorização) ──
  const aluguelMensalBruto = creditoLiquido * (Math.max(0.1, p.aluguelMensalPct) / 100);
  const despesasMensais = aluguelMensalBruto * (Math.max(0, Math.min(60, p.custosImovelPctAluguel)) / 100);
  const aluguelMensalLiquido = aluguelMensalBruto - despesasMensais;
  const fluxoMensalLiquido = aluguelMensalLiquido - parcelaPosContemplacao;
  const valorImovel10Anos = creditoLiquido * Math.pow(1 + Math.max(0, p.valorizacaoAnualImovelPct) / 100, 10);
  const saldoMes120 = tabelaMensal[Math.min(119, tabelaMensal.length - 1)]?.saldoDevedor ?? 0;
  const patrimonioLiquido10Anos = Math.max(0, valorImovel10Anos - saldoMes120);
  const paybackMeses =
    aluguelMensalLiquido > 0 ? Math.ceil(totalInvestidoAteContemplacao / aluguelMensalLiquido) : 0;

  // ── Oferta Tripla (Essencial / Recomendado / Investidor) ──
  const ofertaTripla: ResultadoSimulacaoPro["ofertaTripla"] = (
    [
      { nivel: "Essencial", fator: 0.75 },
      { nivel: "Recomendado", fator: 1.0 },
      { nivel: "Investidor", fator: 1.5 },
    ] as const
  ).map(({ nivel, fator }) => ({
    nivel,
    fator,
    creditoTotal: r2(creditoTotal * fator),
    creditoLiquido: r2(creditoLiquido * fator),
    parcelaInicial: r2(parcelaInicial * fator),
    parcelaDiluida12: r2(parcelaDiluida12 * fator),
    parcelaBaseReduzida: r2(parcelaBaseReduzida * fator),
    parcelaPos: r2(parcelaPosContemplacao * fator),
  }));

  return {
    creditoTotal: r2(creditoTotal),
    creditoLiquido: r2(creditoLiquido),
    parcelaInicial: r2(parcelaInicial),
    parcelaPosContemplacao: r2(parcelaPosContemplacao),
    modoAdesao,
    adesaoValor: r2(adesaoValor),
    adesaoDiluida2Mensal: r2(adesaoDiluida2Mensal),
    adesaoDiluidaMensal: r2(adesaoDiluidaMensal),
    parcelaBaseReduzida: r2(parcelaBaseReduzida),
    parcelaDiluida2: r2(parcelaDiluida2),
    parcelaDiluida12: r2(parcelaDiluida12),
    parcelaAdesaoCheia: r2(parcelaAdesaoCheia),
    taxaTotalPct: r2(taxaTotalPct),
    jurosTaxasValor: r2(jurosTaxasValor),
    seguroMensal: r2(seguroMensalBase),
    parcelaBaseReduzidaSemSeguro: r2(parcelaBaseReduzidaSemSeguro),
    parcelaDiluida2SemSeguro: r2(parcelaDiluida2SemSeguro),
    parcelaDiluida12SemSeguro: r2(parcelaDiluida12SemSeguro),
    parcelaAdesaoCheiaSemSeguro: r2(parcelaAdesaoCheiaSemSeguro),
    parcelaPosContemplacaoSemSeguro: r2(parcelaPosContemplacaoSemSeguro),
    mesesDiluida12,
    mesesAposDiluida12,
    prazoEfetivo,
    totalPago,
    totalPagoComIncc,
    totalReajusteIncc,
    totalTaxas,
    lanceEmbutidoValor: r2(lanceEmbutidoValor),
    lanceProprioValor: r2(lanceProprioValor),
    lanceTotalValor: r2(lanceTotalValor),
    lanceTotalPct: r2(lanceTotalPct),
    cetAnualEstimado,
    tabelaMensal,
    comparativos: {
      financiamento: {
        valorFinanciado: r2(valorFinanciado),
        entrada: r2(entradaFin),
        priceParcela: r2(priceParcela),
        priceTotalPago: r2(priceTotalPago),
        priceJuros: r2(priceJuros),
        economiaPrice: r2(priceTotalPago - totalPago),
        sacPrimeiraParcela: r2(sacPrimeiraParcela),
        sacUltimaParcela: r2(sacUltimaParcela),
        sacTotalPago: r2(sacTotalPago),
        sacJuros: r2(sacJuros),
        economiaSac: r2(sacTotalPago - totalPago),
        rendimentoEntradaRendaFixa: r2(rendimentoEntradaRendaFixa),
      },
      compraAVista: {
        capitalInicial: r2(capitalInicial),
        patrimonioSeInvestido: r2(patrimonioSeInvestido),
        rendimentoLiquido: r2(rendimentoLiquido),
        vantagemConsorcio: r2(vantagemConsorcio),
      },
      vendaCarta: {
        totalInvestidoAteContemplacao: r2(totalInvestidoAteContemplacao),
        valorVendaCarta: r2(valorVendaCarta),
        lucroLiquido: r2(lucroLiquido),
        roiPct: r2(roiPct),
        tirMensalPct: r2(tirMensalPct),
        valorEmRendaFixaMesmoAporte: r2(valorEmRendaFixaMesmoAporte),
        diferencaSobreRendaFixa: r2(valorVendaCarta - valorEmRendaFixaMesmoAporte),
      },
      patrimonial: {
        aluguelMensalBruto: r2(aluguelMensalBruto),
        despesasMensais: r2(despesasMensais),
        aluguelMensalLiquido: r2(aluguelMensalLiquido),
        parcelaPos: r2(parcelaPosContemplacao),
        fluxoMensalLiquido: r2(fluxoMensalLiquido),
        valorImovel10Anos: r2(valorImovel10Anos),
        patrimonioLiquido10Anos: r2(patrimonioLiquido10Anos),
        paybackMeses,
      },
    },
    ofertaTripla,
  };
}


/** Mescla o template padrão de apresentação salvo pela empresa sobre os parâmetros base de uma nova simulação. */
export function mesclarTemplateApresentacao(
  base: ParametrosSimulacaoPro,
  templateBruto: unknown,
): ParametrosSimulacaoPro {
  if (!templateBruto || typeof templateBruto !== "object" || Array.isArray(templateBruto)) return base;
  const t = templateBruto as Record<string, unknown>;
  const parcial: Partial<ParametrosSimulacaoPro> = {};

  if (typeof t.corApresentacao === "string" && t.corApresentacao.trim()) parcial.corApresentacao = t.corApresentacao;
  if (typeof t.taglineConsultor === "string") parcial.taglineConsultor = t.taglineConsultor;
  if (typeof t.fraseCapa === "string") parcial.fraseCapa = t.fraseCapa;
  if (typeof t.fraseCredibilidade === "string") parcial.fraseCredibilidade = t.fraseCredibilidade;

  if (Array.isArray(t.kpisCredibilidade)) {
    const kpis = t.kpisCredibilidade.filter(
      (k): k is KpiCredibilidadeInput =>
        !!k &&
        typeof k === "object" &&
        typeof (k as KpiCredibilidadeInput).valor === "string" &&
        typeof (k as KpiCredibilidadeInput).unidade === "string" &&
        typeof (k as KpiCredibilidadeInput).label === "string",
    );
    if (kpis.length > 0) parcial.kpisCredibilidade = kpis;
  }

  if (Array.isArray(t.slidesExtras)) {
    const slides = t.slidesExtras.filter(
      (s): s is SlideExtraApresentacao =>
        !!s &&
        typeof s === "object" &&
        typeof (s as SlideExtraApresentacao).id === "string" &&
        typeof (s as SlideExtraApresentacao).titulo === "string" &&
        typeof (s as SlideExtraApresentacao).conteudo === "string" &&
        typeof (s as SlideExtraApresentacao).posicao === "string",
    );
    parcial.slidesExtras = slides;
  }

  return { ...base, ...parcial };
}
