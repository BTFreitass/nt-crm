export type EntradaSimulacaoMcmv = {
  valorImovel: number;
  rendaFamiliar: number;
  entrada: number;
  fgts: number;
  prazoMeses: number;
  cotistaFgts: boolean;
  /** Se informado (>= 0), substitui o cálculo estimado de subsídio MCMV */
  subsidioManual?: number | null;
  /** Se informado (> 0), substitui a taxa padrão da faixa */
  taxaJurosManual?: number | null;
};

export type ResultadoSimulacaoMcmv = {
  faixaMcmv: string;
  taxaJurosAa: number;
  taxaMensal: number;
  subsidio: number;
  entrada: number;
  fgts: number;
  valorFinanciado: number;
  percentualFinanciado: number;
  prazoMeses: number;
  primeiraParcelaSac: number;
  ultimaParcelaSac: number;
  parcelaPrice: number;
  totalPagoSac: number;
  totalPagoPrice: number;
  comprometimentoSacPct: number;
  comprometimentoPricePct: number;
  statusRenda: "OK" | "LIMITE" | "ACIMA_30";
  dicas: string[];
};

const TETO_IMOVEL_MCMV_1_2 = 264_000;
const TETO_IMOVEL_MCMV_3 = 350_000;
const TETO_IMOVEL_MCMV_4 = 500_000;

/**
 * Calcula estimativa de enquadramento MCMV / Caixa (Faixas 1 a 4 + SBPE)
 * com SAC e PRICE, subsídio estimado, cota máxima de financiamento (80%) e comprometimento de renda (30%).
 */
export function calcularSimulacaoMcmv(input: EntradaSimulacaoMcmv): ResultadoSimulacaoMcmv {
  const valorImovel = Math.max(0, Number.isFinite(input.valorImovel) ? input.valorImovel : 0);
  const rendaFamiliar = Math.max(0, Number.isFinite(input.rendaFamiliar) ? input.rendaFamiliar : 0);
  const entrada = Math.max(0, Number.isFinite(input.entrada) ? input.entrada : 0);
  const fgts = Math.max(0, Number.isFinite(input.fgts) ? input.fgts : 0);
  const prazoMeses = Math.min(420, Math.max(12, Math.round(input.prazoMeses || 420)));
  const descontoCotista = input.cotistaFgts ? 0.5 : 0;

  let faixaMcmv = "SBPE · Mercado";
  let taxaPadrao = 10.99;
  let subsidioEstimado = 0;

  if (rendaFamiliar > 0 && rendaFamiliar <= 2850 && valorImovel <= TETO_IMOVEL_MCMV_1_2) {
    faixaMcmv = "MCMV · Faixa 1";
    taxaPadrao = Math.max(4.0, 4.75 - descontoCotista);
    // Subsídio estimado até R$ 55.000 (decrescente conforme renda)
    const fator = Math.max(0.25, 1 - (rendaFamiliar - 1400) / 2200);
    subsidioEstimado = Math.round(Math.min(55_000, Math.max(12_000, 55_000 * fator)) / 100) * 100;
  } else if (rendaFamiliar > 2850 && rendaFamiliar <= 4700 && valorImovel <= TETO_IMOVEL_MCMV_1_2) {
    faixaMcmv = "MCMV · Faixa 2";
    const frac = (rendaFamiliar - 2850) / (4700 - 2850);
    taxaPadrao = Math.max(4.75, 5.25 + frac * 1.75 - descontoCotista);
    // Subsídio decrescente até zerar próximo de R$ 4.400
    const fator = Math.max(0, 1 - (rendaFamiliar - 2850) / 1550);
    subsidioEstimado = Math.round((32_000 * fator) / 100) * 100;
  } else if (rendaFamiliar > 0 && rendaFamiliar <= 8600 && valorImovel <= TETO_IMOVEL_MCMV_3) {
    faixaMcmv = "MCMV · Faixa 3";
    taxaPadrao = Math.max(7.16, 8.16 - descontoCotista);
    subsidioEstimado = 0;
  } else if (rendaFamiliar > 0 && rendaFamiliar <= 12000 && valorImovel <= TETO_IMOVEL_MCMV_4) {
    faixaMcmv = "MCMV · Faixa 4";
    taxaPadrao = 10.0;
    subsidioEstimado = 0;
  } else {
    faixaMcmv = "SBPE · Caixa";
    taxaPadrao = Math.max(9.99, 10.99 - (input.cotistaFgts ? 0.25 : 0));
    subsidioEstimado = 0;
  }

  const subsidio =
    input.subsidioManual !== undefined && input.subsidioManual !== null && input.subsidioManual >= 0
      ? input.subsidioManual
      : subsidioEstimado;

  const taxaJurosAa =
    input.taxaJurosManual !== undefined && input.taxaJurosManual !== null && input.taxaJurosManual > 0
      ? input.taxaJurosManual
      : Number(taxaPadrao.toFixed(2));

  const valorFinanciado = Math.max(0, valorImovel - entrada - fgts - subsidio);
  const percentualFinanciado = valorImovel > 0 ? (valorFinanciado / valorImovel) * 100 : 0;

  // Taxa mensal efetiva
  const taxaMensal = Math.pow(1 + taxaJurosAa / 100, 1 / 12) - 1;

  // Seguro MIP/DFI + taxa adm estimada Caixa (valor médio prático ~R$ 45/mês para estimativa)
  const segurosEstimados = valorFinanciado > 0 ? 45 : 0;

  // SAC
  const amortizacaoSac = prazoMeses > 0 ? valorFinanciado / prazoMeses : 0;
  const primeiraParcelaSac = valorFinanciado > 0 ? amortizacaoSac + valorFinanciado * taxaMensal + segurosEstimados : 0;
  const ultimaParcelaSac = valorFinanciado > 0 ? amortizacaoSac + amortizacaoSac * taxaMensal + segurosEstimados : 0;
  const totalPagoSac =
    valorFinanciado > 0 ? ((primeiraParcelaSac + ultimaParcelaSac) / 2) * prazoMeses : 0;

  // PRICE
  let parcelaPrice = 0;
  if (valorFinanciado > 0) {
    if (taxaMensal > 0) {
      const fatorPrice = Math.pow(1 + taxaMensal, prazoMeses);
      parcelaPrice = (valorFinanciado * (taxaMensal * fatorPrice)) / (fatorPrice - 1) + segurosEstimados;
    } else {
      parcelaPrice = valorFinanciado / prazoMeses + segurosEstimados;
    }
  }
  const totalPagoPrice = parcelaPrice * prazoMeses;

  const comprometimentoSacPct = rendaFamiliar > 0 ? (primeiraParcelaSac / rendaFamiliar) * 100 : 0;
  const comprometimentoPricePct = rendaFamiliar > 0 ? (parcelaPrice / rendaFamiliar) * 100 : 0;

  const menorComprometimento = Math.min(comprometimentoSacPct, comprometimentoPricePct);
  let statusRenda: "OK" | "LIMITE" | "ACIMA_30" = "OK";
  if (rendaFamiliar > 0) {
    if (menorComprometimento > 30.5) statusRenda = "ACIMA_30";
    else if (comprometimentoSacPct > 30.5) statusRenda = "LIMITE";
  }

  const dicas: string[] = [];
  if (percentualFinanciado > 80.1) {
    const faltaEntrada = Math.max(0, valorFinanciado - valorImovel * 0.8);
    dicas.push(
      `O financiamento está em ${percentualFinanciado.toFixed(1)}% do imóvel (cota usual Caixa até 80%). Aumente a entrada/FGTS em cerca de R$ ${Math.ceil(faltaEntrada).toLocaleString("pt-BR")} ou parcele o saldo com a construtora.`,
    );
  }
  if (statusRenda === "ACIMA_30") {
    dicas.push(
      `A menor parcela (PRICE: ${comprometimentoPricePct.toFixed(1)}%) ultrapassa o limite usual de 30% da renda familiar. Avalie compor renda, usar FGTS ou aumentar a entrada.`,
    );
  } else if (statusRenda === "LIMITE") {
    dicas.push(
      `Na tabela PRICE a parcela cabe dentro de 30% da renda (${comprometimentoPricePct.toFixed(1)}%), enquanto na SAC fica em ${comprometimentoSacPct.toFixed(1)}%.`,
    );
  }
  if (input.cotistaFgts && faixaMcmv.startsWith("MCMV")) {
    dicas.push("Desconto de cotista FGTS (3+ anos de carteira assinada) aplicado na taxa de juros (-0,5% a.a.).");
  }

  return {
    faixaMcmv,
    taxaJurosAa,
    taxaMensal,
    subsidio,
    entrada,
    fgts,
    valorFinanciado,
    percentualFinanciado,
    prazoMeses,
    primeiraParcelaSac,
    ultimaParcelaSac,
    parcelaPrice,
    totalPagoSac,
    totalPagoPrice,
    comprometimentoSacPct,
    comprometimentoPricePct,
    statusRenda,
    dicas,
  };
}
