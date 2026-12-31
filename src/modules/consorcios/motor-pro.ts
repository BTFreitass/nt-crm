/**
 * Motor matemático avançado do Consórcio Pro (3 modos: Novo, Contemplado, Estruturada),
 * tabela mês a mês com reajuste anual INCC/IPCA, 4 comparativos financeiros e Oferta Tripla.
 * 100% puro (roda no servidor e no navegador).
 */

import { ErroNegocio } from "@/lib/erro-negocio";
import type { ModoAdesao } from "./calculadora-consorcio";

export const AVISO_SIMULACAO_CONSORCIO =
  "Simulação estimativa de caráter ilustrativo, sujeita à análise de crédito, disponibilidade de cotas, reajustes do índice do grupo e regras vigentes da administradora.";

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
  /** Desembolso inicial efetivo (lance próprio ou ágio + taxa de transferência na contemplada). */
  desembolsoInicial: number;
  /** Taxa média anual simples (sem INCC). Não equivale a juros compostos/CET bancário. */
  taxaMediaAnualSemIncc: number;
  /** Taxa média anual simples somada à estimativa de reajuste anual (INCC/IPCA). */
  taxaMediaAnualComIncc: number;
  /** Alias legado para taxaMediaAnualSemIncc (mantido para compatibilidade interna). */
  cetAnualEstimado: number;
  /** Saldo devedor residual ao final do prazo simulado (ex.: contemplação no último mês). */
  saldoResidualFinal: number;
  /** Alertas técnicos da simulação (saldo residual, etc.) exibidos ao corretor e ao cliente. */
  avisos: string[];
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

interface UnidadeSimulada {
  creditoTotal: number;
  creditoLiquido: number;
  prazoEfetivo: number;
  taxaAdmPct: number;
  fundoReservaPct: number;
  taxaAdesaoEfetiva: number;
  jurosTaxasValor: number;
  adesaoValor: number;
  adesaoDiluida2Mensal: number;
  adesaoDiluidaMensal: number;
  seguroMensalBase: number;
  parcelaBaseReduzidaSemSeguro: number;
  parcelaBaseReduzida: number;
  parcelaDiluida2SemSeguro: number;
  parcelaDiluida2: number;
  parcelaDiluida12SemSeguro: number;
  parcelaDiluida12: number;
  parcelaAdesaoCheiaSemSeguro: number;
  parcelaAdesaoCheia: number;
  parcelaInicial: number;
  parcelaPosContemplacao: number;
  parcelaPosContemplacaoSemSeguro: number;
  lanceEmbutidoValor: number;
  lanceProprioValor: number;
  desembolsoInicial: number;
  totalPagoSemIncc: number;
  totalPagoComIncc: number;
  saldoResidualFinal: number;
  tabelaMensal: LinhaTabelaMensal[];
}

function simularUnidadeNovoOuGrupo(opts: {
  creditoTotal: number;
  prazoRestante: number;
  taxaAdmPct: number;
  fundoReservaPct: number;
  taxaAdesaoEfetiva: number;
  modoAdesao: ModoAdesao;
  seguroMensalPct: number;
  redutorPct: number;
  embutidoPct: number;
  proprioPct: number;
  mesContemplacao: number;
  estrategiaPosLance: EstrategiaPosLance;
  correcaoAnualPct: number;
  periodoReajusteMeses: number;
}): UnidadeSimulada {
  const creditoTotal = Math.max(10_000, opts.creditoTotal);
  const prazoBase = Math.round(opts.prazoRestante);
  if (!Number.isFinite(prazoBase) || prazoBase < 12 || prazoBase > 360) {
    throw new ErroNegocio("Prazo restante inválido: informe um prazo com pelo menos 12 meses (máximo 360 meses).");
  }
  const taxaAdmPct = Math.max(0, opts.taxaAdmPct);
  const fundoReservaPct = Math.max(0, opts.fundoReservaPct);
  const taxaAdesaoEfetiva = Math.max(0, opts.taxaAdesaoEfetiva);
  const redutorPct = Math.max(0, Math.min(70, opts.redutorPct));
  const embutidoPct = Math.max(0, Math.min(50, opts.embutidoPct));
  const proprioPct = Math.max(0, Math.min(80, opts.proprioPct));
  const mesContemplacao = Math.max(1, Math.min(prazoBase, Math.round(opts.mesContemplacao)));

  const taxaTotalPct = taxaAdmPct + fundoReservaPct + taxaAdesaoEfetiva;
  const jurosTaxasValor = creditoTotal * (taxaTotalPct / 100);
  const valorTotalComTaxas = creditoTotal + jurosTaxasValor;
  const adesaoValor = creditoTotal * (taxaAdesaoEfetiva / 100);
  const adesaoDiluida2Mensal = adesaoValor / 2;
  const adesaoDiluidaMensal = adesaoValor / 12;
  const seguroMensalBase = valorTotalComTaxas * (Math.max(0, opts.seguroMensalPct) / 100);

  const lanceEmbutidoValor = creditoTotal * (embutidoPct / 100);
  const lanceProprioValor = creditoTotal * (proprioPct / 100);

  let creditoLiquido = Math.max(0, creditoTotal - lanceEmbutidoValor);
  if (opts.estrategiaPosLance === "REDUZIR_CREDITO" && redutorPct > 0) {
    creditoLiquido = Math.max(0, creditoLiquido * (1 - redutorPct / 100));
  }

  const reajustePeriodo = Math.max(3, Math.round(opts.periodoReajusteMeses || 12));
  const taxaReajuste = Math.max(0, opts.correcaoAnualPct) / 100;
  const fatorReajustePeriodo = Math.pow(1 + taxaReajuste, reajustePeriodo / 12);

  let creditoAtual = creditoTotal;
  let saldoDevedor = valorTotalComTaxas;
  let parcelaBaseCheia = saldoDevedor / prazoBase;
  const fatorReduzido = 1 - redutorPct / 100;
  const parcelaBaseReduzidaSemSeguro =
    (creditoTotal * fatorReduzido +
      creditoTotal * (fundoReservaPct / 100) * fatorReduzido +
      creditoTotal * (taxaAdmPct / 100)) /
    prazoBase;
  let parcelaBaseReduzidaSemSeguroAtual = parcelaBaseReduzidaSemSeguro;
  const parcelaBaseReduzida = parcelaBaseReduzidaSemSeguro + seguroMensalBase;
  const parcelaDiluida2SemSeguro = parcelaBaseReduzidaSemSeguro + adesaoDiluida2Mensal;
  const parcelaDiluida2 = parcelaDiluida2SemSeguro + seguroMensalBase;
  const parcelaDiluida12SemSeguro = parcelaBaseReduzidaSemSeguro + adesaoDiluidaMensal;
  const parcelaDiluida12 = parcelaDiluida12SemSeguro + seguroMensalBase;
  const parcelaAdesaoCheiaSemSeguro = parcelaBaseReduzidaSemSeguro + adesaoValor;
  const parcelaAdesaoCheia = parcelaAdesaoCheiaSemSeguro + seguroMensalBase;

  let parcelaInicial =
    opts.modoAdesao === "DILUIDA_12"
      ? parcelaDiluida12
      : opts.modoAdesao === "DILUIDA_2"
        ? parcelaDiluida2
        : opts.modoAdesao === "PRIMEIRA"
          ? parcelaAdesaoCheia
          : parcelaBaseReduzida;
  let parcelaPosContemplacao = parcelaInicial;
  let parcelaPosContemplacaoSemSeguro = parcelaInicial - seguroMensalBase;
  let prazoEfetivo = prazoBase;
  let totalPagoAcumulado = 0;
  let totalPagoSemInccAcumulado = 0;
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
    const parcelaSemSeguro = !jaContemplou ? parcelaBaseReduzidaSemSeguroAtual : saldoDevedor / mesesRestantesAgora;

    const acrescimoAdesaoMes =
      jaContemplou || opts.modoAdesao === "SEM_ADESAO"
        ? 0
        : opts.modoAdesao === "DILUIDA_12"
          ? mes <= 12
            ? adesaoDiluidaMensal
            : 0
          : opts.modoAdesao === "DILUIDA_2"
            ? mes <= 2
              ? adesaoDiluida2Mensal
              : 0
            : mes === 1
              ? adesaoValor
              : 0;
    const amortizacaoMes = parcelaSemSeguro + acrescimoAdesaoMes;
    const parcelaMes = amortizacaoMes + seguroMensalBase;

    if (mes === 1) parcelaInicial = parcelaMes;
    saldoDevedor = Math.max(0, saldoDevedor - amortizacaoMes);
    totalPagoAcumulado += parcelaMes;
    const amortizacaoSemIncc = parcelaSemSeguro / fatorAcumuladoIncc + acrescimoAdesaoMes;
    const parcelaMesSemIncc = amortizacaoSemIncc + seguroMensalBase;
    totalPagoSemInccAcumulado += parcelaMesSemIncc;

    if (contempladoNesteMes && !jaContemplou) {
      jaContemplou = true;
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
        if (opts.estrategiaPosLance === "REDUZIR_PRAZO" && parcelaBaseCheia > 0) {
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

  const totalPagoSemIncc = Math.max(0, valorTotalComTaxas - lanceEmbutidoValor) + seguroMensalBase * prazoEfetivo;
  const totalPagoComIncc = taxaReajuste > 0 ? Math.max(totalPagoSemIncc, totalPagoAcumulado) : totalPagoSemIncc;

  return {
    creditoTotal,
    creditoLiquido,
    prazoEfetivo,
    taxaAdmPct,
    fundoReservaPct,
    taxaAdesaoEfetiva,
    jurosTaxasValor,
    adesaoValor,
    adesaoDiluida2Mensal,
    adesaoDiluidaMensal,
    seguroMensalBase,
    parcelaBaseReduzidaSemSeguro,
    parcelaBaseReduzida,
    parcelaDiluida2SemSeguro,
    parcelaDiluida2,
    parcelaDiluida12SemSeguro,
    parcelaDiluida12,
    parcelaAdesaoCheiaSemSeguro,
    parcelaAdesaoCheia,
    parcelaInicial,
    parcelaPosContemplacao,
    parcelaPosContemplacaoSemSeguro,
    lanceEmbutidoValor,
    lanceProprioValor,
    desembolsoInicial: lanceProprioValor,
    totalPagoSemIncc,
    totalPagoComIncc,
    saldoResidualFinal: saldoDevedor > 0.5 ? r2(saldoDevedor) : 0,
    tabelaMensal,
  };
}

function simularCartaContemplada(
  carta: CartaContempladaInput,
  correcaoAnualPct: number,
  periodoReajusteMeses: number,
): UnidadeSimulada {
  const prazoBase = Math.round(carta.prazoRestante);
  if (!Number.isFinite(prazoBase) || prazoBase < 12 || prazoBase > 360) {
    throw new ErroNegocio("Prazo restante inválido na carta contemplada: informe entre 12 e 360 meses.");
  }
  const creditoTotal = Math.max(10_000, Math.max(0, carta.valorCredito));
  const desembolsoInicial = Math.max(0, carta.valorAgio) + Math.max(0, carta.taxaTransferencia);
  const parcelaSemInccBase = Math.max(0, carta.parcelaAtual) + Math.max(0, carta.seguroMensal);
  const reajustePeriodo = Math.max(3, Math.round(periodoReajusteMeses || 12));
  const taxaReajuste = Math.max(0, correcaoAnualPct) / 100;
  const fatorReajustePeriodo = Math.pow(1 + taxaReajuste, reajustePeriodo / 12);

  let creditoAtual = creditoTotal;
  let parcelaAtual = parcelaSemInccBase;
  let saldoDevedor = parcelaSemInccBase * prazoBase;
  let totalPagoAcumulado = desembolsoInicial;
  let totalPagoSemInccAcumulado = desembolsoInicial;

  const tabelaMensal: LinhaTabelaMensal[] = [];

  for (let mes = 1; mes <= prazoBase; mes++) {
    const reajusteAplicado = mes > 1 && (mes - 1) % reajustePeriodo === 0 && taxaReajuste > 0;
    if (reajusteAplicado) {
      creditoAtual *= fatorReajustePeriodo;
      parcelaAtual *= fatorReajustePeriodo;
      saldoDevedor *= fatorReajustePeriodo;
    }

    saldoDevedor = Math.max(0, saldoDevedor - parcelaAtual);
    totalPagoAcumulado += parcelaAtual;
    // 6.6: Coluna "Sem INCC" no modo CONTEMPLADO soma sempre a parcela fixa sem reajuste INCC.
    totalPagoSemInccAcumulado += parcelaSemInccBase;

    tabelaMensal.push({
      mes,
      parcela: r2(parcelaAtual),
      embutido: 0,
      creditoAtualizado: r2(creditoAtual),
      reajusteAplicado,
      contempladoNesteMes: mes === 1,
      totalPagoAcumulado: r2(totalPagoAcumulado),
      parcelaSemIncc: r2(parcelaSemInccBase),
      totalPagoSemIncc: r2(totalPagoSemInccAcumulado),
      saldoDevedor: r2(saldoDevedor),
    });
  }

  const totalPagoSemIncc = desembolsoInicial + parcelaSemInccBase * prazoBase;
  const totalPagoComIncc = taxaReajuste > 0 ? Math.max(totalPagoSemIncc, totalPagoAcumulado) : totalPagoSemIncc;

  return {
    creditoTotal,
    creditoLiquido: creditoTotal,
    prazoEfetivo: prazoBase,
    taxaAdmPct: 0,
    fundoReservaPct: 0,
    taxaAdesaoEfetiva: 0,
    jurosTaxasValor: 0,
    adesaoValor: 0,
    adesaoDiluida2Mensal: 0,
    adesaoDiluidaMensal: 0,
    seguroMensalBase: Math.max(0, carta.seguroMensal),
    parcelaBaseReduzidaSemSeguro: Math.max(0, carta.parcelaAtual),
    parcelaBaseReduzida: parcelaSemInccBase,
    parcelaDiluida2SemSeguro: Math.max(0, carta.parcelaAtual),
    parcelaDiluida2: parcelaSemInccBase,
    parcelaDiluida12SemSeguro: Math.max(0, carta.parcelaAtual),
    parcelaDiluida12: parcelaSemInccBase,
    parcelaAdesaoCheiaSemSeguro: Math.max(0, carta.parcelaAtual),
    parcelaAdesaoCheia: parcelaSemInccBase,
    parcelaInicial: parcelaSemInccBase,
    parcelaPosContemplacao: parcelaSemInccBase,
    parcelaPosContemplacaoSemSeguro: Math.max(0, carta.parcelaAtual),
    lanceEmbutidoValor: 0,
    lanceProprioValor: desembolsoInicial,
    desembolsoInicial,
    totalPagoSemIncc,
    totalPagoComIncc,
    saldoResidualFinal: saldoDevedor > 0.5 ? r2(saldoDevedor) : 0,
    tabelaMensal,
  };
}

export function calcularSimulacaoPro(input: ParametrosSimulacaoPro): ResultadoSimulacaoPro {
  const p = normalizarParametrosPro(input);

  const modoAdesao: ModoAdesao =
    p.modo === "CONTEMPLADO"
      ? "SEM_ADESAO"
      : p.modoAdesao === "DILUIDA_2" || p.modoAdesao === "DILUIDA_12" || p.modoAdesao === "SEM_ADESAO"
        ? p.modoAdesao
        : "PRIMEIRA";
  const taxaAdesaoEfetiva = modoAdesao === "SEM_ADESAO" ? 0 : Math.max(0, p.taxaAdesaoPct);

  // 6.2: Calcula cada grupo/carta separadamente e soma mês a mês.
  let unidades: UnidadeSimulada[];
  if (p.modo === "CONTEMPLADO") {
    unidades = p.cartasContempladas.map((carta) =>
      simularCartaContemplada(carta, p.correcaoAnualPct, p.periodoReajusteMeses),
    );
  } else if (p.modo === "ESTRUTURADA") {
    const ehSorteio = p.tipoContemplacao === "SORTEIO";
    const proprioPct = ehSorteio ? 0 : Math.max(0, Math.min(80, p.lanceProprioPct));
    unidades = p.gruposEstruturados.map((g) =>
      simularUnidadeNovoOuGrupo({
        creditoTotal: Math.max(0, g.valorCredito) * Math.max(1, g.qtdCotas),
        prazoRestante: g.prazoMeses,
        taxaAdmPct: g.taxaAdmPct,
        fundoReservaPct: g.fundoReservaPct,
        taxaAdesaoEfetiva,
        modoAdesao,
        seguroMensalPct: p.seguroMensalPct,
        redutorPct: g.redutorParcelaPct,
        // 6.2: Em ESTRUTURADA com SORTEIO, nunca descontar lance embutido.
        embutidoPct: ehSorteio ? 0 : g.embutidoPct,
        proprioPct,
        mesContemplacao: p.mesContemplacao,
        estrategiaPosLance: p.estrategiaPosLance,
        correcaoAnualPct: p.correcaoAnualPct,
        periodoReajusteMeses: p.periodoReajusteMeses,
      }),
    );
  } else {
    const ehSorteio = p.tipoContemplacao === "SORTEIO";
    const prazoRestante = Math.round(p.prazoMeses - p.assembleiasRealizadas);
    unidades = [
      simularUnidadeNovoOuGrupo({
        creditoTotal: Math.max(10_000, p.valorCredito * Math.max(1, p.qtdCotas)),
        prazoRestante,
        taxaAdmPct: p.taxaAdmPct,
        fundoReservaPct: p.fundoReservaPct,
        taxaAdesaoEfetiva,
        modoAdesao,
        seguroMensalPct: p.seguroMensalPct,
        redutorPct: p.redutorParcelaPct,
        embutidoPct: ehSorteio ? 0 : p.lanceEmbutidoPct,
        proprioPct: ehSorteio ? 0 : p.lanceProprioPct,
        mesContemplacao: p.mesContemplacao,
        estrategiaPosLance: p.estrategiaPosLance,
        correcaoAnualPct: p.correcaoAnualPct,
        periodoReajusteMeses: p.periodoReajusteMeses,
      }),
    ];
  }

  const creditoTotal = unidades.reduce((a, u) => a + u.creditoTotal, 0);
  const creditoLiquido = unidades.reduce((a, u) => a + u.creditoLiquido, 0);
  const prazoEfetivo = Math.max(...unidades.map((u) => u.prazoEfetivo));
  const mesContemplacao = p.modo === "CONTEMPLADO" ? 1 : Math.max(1, Math.min(prazoEfetivo, Math.round(p.mesContemplacao)));
  const jurosTaxasValor = unidades.reduce((a, u) => a + u.jurosTaxasValor, 0);
  const taxaTotalPct = p.modo === "CONTEMPLADO" || creditoTotal <= 0 ? 0 : (jurosTaxasValor / creditoTotal) * 100;
  const adesaoValor = unidades.reduce((a, u) => a + u.adesaoValor, 0);
  const adesaoDiluida2Mensal = unidades.reduce((a, u) => a + u.adesaoDiluida2Mensal, 0);
  const adesaoDiluidaMensal = unidades.reduce((a, u) => a + u.adesaoDiluidaMensal, 0);
  const seguroMensalBase = unidades.reduce((a, u) => a + u.seguroMensalBase, 0);
  const parcelaBaseReduzidaSemSeguro = unidades.reduce((a, u) => a + u.parcelaBaseReduzidaSemSeguro, 0);
  const parcelaBaseReduzida = unidades.reduce((a, u) => a + u.parcelaBaseReduzida, 0);
  const parcelaDiluida2SemSeguro = unidades.reduce((a, u) => a + u.parcelaDiluida2SemSeguro, 0);
  const parcelaDiluida2 = unidades.reduce((a, u) => a + u.parcelaDiluida2, 0);
  const parcelaDiluida12SemSeguro = unidades.reduce((a, u) => a + u.parcelaDiluida12SemSeguro, 0);
  const parcelaDiluida12 = unidades.reduce((a, u) => a + u.parcelaDiluida12, 0);
  const parcelaAdesaoCheiaSemSeguro = unidades.reduce((a, u) => a + u.parcelaAdesaoCheiaSemSeguro, 0);
  const parcelaAdesaoCheia = unidades.reduce((a, u) => a + u.parcelaAdesaoCheia, 0);
  const parcelaInicial = unidades.reduce((a, u) => a + u.parcelaInicial, 0);
  const parcelaPosContemplacao = unidades.reduce((a, u) => a + u.parcelaPosContemplacao, 0);
  const parcelaPosContemplacaoSemSeguro = unidades.reduce((a, u) => a + u.parcelaPosContemplacaoSemSeguro, 0);
  const lanceEmbutidoValor = unidades.reduce((a, u) => a + u.lanceEmbutidoValor, 0);
  const lanceProprioValor = unidades.reduce((a, u) => a + u.lanceProprioValor, 0);
  const desembolsoInicial = unidades.reduce((a, u) => a + u.desembolsoInicial, 0);
  const lanceTotalValor = lanceEmbutidoValor + lanceProprioValor;
  const lanceTotalPct = creditoTotal > 0 ? (lanceTotalValor / creditoTotal) * 100 : 0;
  const mesesDiluida12 = Math.min(12, prazoEfetivo);
  const mesesAposDiluida12 = Math.max(0, prazoEfetivo - mesesDiluida12);
  const saldoResidualFinal = r2(unidades.reduce((a, u) => a + u.saldoResidualFinal, 0));

  // Consolida a tabela mês a mês somando todas as unidades (grupos ou cartas contempladas)
  const tabelaMensal: LinhaTabelaMensal[] = [];
  for (let mes = 1; mes <= prazoEfetivo; mes++) {
    let parcelaMes = 0;
    let embutidoMes = 0;
    let creditoAtualMes = 0;
    let reajusteAplicado = false;
    let contempladoNesteMes = false;
    let totalPagoMes = 0;
    let parcelaSemInccMes = 0;
    let totalPagoSemInccMes = 0;
    let saldoDevedorMes = 0;

    for (const u of unidades) {
      const idx = mes - 1;
      const linha = u.tabelaMensal[idx];
      const ultima = u.tabelaMensal[u.tabelaMensal.length - 1];
      if (linha) {
        parcelaMes += linha.parcela;
        embutidoMes += linha.embutido;
        creditoAtualMes += linha.creditoAtualizado;
        reajusteAplicado = reajusteAplicado || linha.reajusteAplicado;
        contempladoNesteMes = contempladoNesteMes || linha.contempladoNesteMes;
        totalPagoMes += linha.totalPagoAcumulado;
        parcelaSemInccMes += linha.parcelaSemIncc;
        totalPagoSemInccMes += linha.totalPagoSemIncc;
        saldoDevedorMes += linha.saldoDevedor;
      } else if (ultima) {
        // Grupo/carta de prazo menor já quitado: mantém crédito atualizado e totais acumulados, parcela 0
        creditoAtualMes += ultima.creditoAtualizado;
        totalPagoMes += ultima.totalPagoAcumulado;
        totalPagoSemInccMes += ultima.totalPagoSemIncc;
        saldoDevedorMes += ultima.saldoDevedor;
      }
    }

    tabelaMensal.push({
      mes,
      parcela: r2(parcelaMes),
      embutido: r2(embutidoMes),
      creditoAtualizado: r2(creditoAtualMes),
      reajusteAplicado,
      contempladoNesteMes,
      totalPagoAcumulado: r2(totalPagoMes),
      parcelaSemIncc: r2(parcelaSemInccMes),
      totalPagoSemIncc: r2(totalPagoSemInccMes),
      saldoDevedor: r2(saldoDevedorMes),
    });
  }

  const totalPago = r2(unidades.reduce((a, u) => a + u.totalPagoSemIncc, 0));
  const totalPagoComIncc = r2(unidades.reduce((a, u) => a + u.totalPagoComIncc, 0));
  const totalReajusteIncc = r2(Math.max(0, totalPagoComIncc - totalPago));
  const totalTaxas = r2(Math.max(0, totalPago - creditoLiquido));
  const anosEfetivos = Math.max(1, prazoEfetivo / 12);
  // 6.3: Taxa média ao ano (nunca chamada de CET bancário nem comparada como equivalente a juros compostos)
  const taxaMediaAnualSemIncc = r2(creditoLiquido > 0 ? ((totalPago / creditoLiquido - 1) / anosEfetivos) * 100 : 0);
  const taxaMediaAnualComIncc = r2(
    creditoLiquido > 0 ? ((totalPagoComIncc / creditoLiquido - 1) / anosEfetivos) * 100 : 0,
  );
  const cetAnualEstimado = taxaMediaAnualSemIncc;

  const avisos: string[] = [];
  if (saldoResidualFinal > 0.5) {
    avisos.push(
      `Atenção: há saldo devedor residual estimado de R$ ${saldoResidualFinal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ao fim do prazo simulado (ajuste o mês de contemplação ou a estratégia de lance).`,
    );
  }
  if (desembolsoInicial > 0) {
    avisos.push(
      `Esta simulação prevê desembolso inicial de R$ ${desembolsoInicial.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${p.modo === "CONTEMPLADO" ? "ágio + transferência da carta" : "lance com recurso próprio"}).`,
    );
  }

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
    desembolsoInicial: r2(desembolsoInicial),
    taxaMediaAnualSemIncc,
    taxaMediaAnualComIncc,
    cetAnualEstimado,
    saldoResidualFinal,
    avisos,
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
