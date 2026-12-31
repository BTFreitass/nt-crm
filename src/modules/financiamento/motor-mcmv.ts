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

/** Tabela oficial unificada do Minha Casa Minha Vida (vigente desde 22/04/2026 — FUN-06). */
export const TABELA_MCMV_VIGENTE = {
  vigencia: "22/04/2026",
  faixa1: { rendaMax: 3_200, tetoImovelMin: 210_000, tetoImovelMax: 275_000, taxaBaseAa: 4.75, subsidioMax: 55_000 },
  faixa2: { rendaMax: 5_000, tetoImovelMin: 210_000, tetoImovelMax: 275_000, taxaMinAa: 5.25, taxaMaxAa: 7.0, subsidioMax: 32_000 },
  faixa3: { rendaMax: 9_600, tetoImovelMax: 400_000, taxaBaseAa: 8.16 },
  faixa4: { rendaMax: 13_000, tetoImovelMax: 600_000, taxaBaseAa: 10.0 },
  sbpe: { taxaBaseAa: 10.99 },
} as const;

export function detectarFaixaMcmvPorRenda(renda: number): string {
  if (renda <= 0) return "Informe a renda";
  if (renda <= TABELA_MCMV_VIGENTE.faixa1.rendaMax) {
    return "Elegível MCMV Faixa 1 (subsídio até R$ 55 mil · teto R$ 210k–275k)";
  }
  if (renda <= TABELA_MCMV_VIGENTE.faixa2.rendaMax) {
    return "Elegível MCMV Faixa 2 (subsídio até R$ 32 mil · teto R$ 210k–275k)";
  }
  if (renda <= TABELA_MCMV_VIGENTE.faixa3.rendaMax) {
    return "Elegível MCMV Faixa 3 (juros reduzidos · teto R$ 400 mil)";
  }
  if (renda <= TABELA_MCMV_VIGENTE.faixa4.rendaMax) {
    return "Elegível MCMV Faixa 4 (Classe Média · teto R$ 600 mil)";
  }
  return "Financiamento SBPE (Mercado)";
}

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
  let taxaPadrao: number = TABELA_MCMV_VIGENTE.sbpe.taxaBaseAa;
  let subsidioEstimado = 0;

  const { faixa1, faixa2, faixa3, faixa4, sbpe } = TABELA_MCMV_VIGENTE;

  if (rendaFamiliar > 0 && rendaFamiliar <= faixa1.rendaMax && valorImovel <= faixa1.tetoImovelMax) {
    faixaMcmv = "MCMV · Faixa 1";
    taxaPadrao = Math.max(4.0, faixa1.taxaBaseAa - descontoCotista);
    // Subsídio estimado até R$ 55.000 (decrescente conforme renda)
    const fator = Math.max(0.25, 1 - (rendaFamiliar - 1400) / 2400);
    subsidioEstimado = Math.round(Math.min(faixa1.subsidioMax, Math.max(12_000, faixa1.subsidioMax * fator)) / 100) * 100;
  } else if (rendaFamiliar > faixa1.rendaMax && rendaFamiliar <= faixa2.rendaMax && valorImovel <= faixa2.tetoImovelMax) {
    faixaMcmv = "MCMV · Faixa 2";
    const frac = (rendaFamiliar - faixa1.rendaMax) / (faixa2.rendaMax - faixa1.rendaMax);
    taxaPadrao = Math.max(4.75, faixa2.taxaMinAa + frac * (faixa2.taxaMaxAa - faixa2.taxaMinAa) - descontoCotista);
    // Subsídio decrescente até zerar próximo do topo da Faixa 2
    const fator = Math.max(0, 1 - (rendaFamiliar - faixa1.rendaMax) / 1550);
    subsidioEstimado = Math.round((faixa2.subsidioMax * fator) / 100) * 100;
  } else if (rendaFamiliar > 0 && rendaFamiliar <= faixa3.rendaMax && valorImovel <= faixa3.tetoImovelMax) {
    faixaMcmv = "MCMV · Faixa 3";
    taxaPadrao = Math.max(7.16, faixa3.taxaBaseAa - descontoCotista);
    subsidioEstimado = 0;
  } else if (rendaFamiliar > 0 && rendaFamiliar <= faixa4.rendaMax && valorImovel <= faixa4.tetoImovelMax) {
    faixaMcmv = "MCMV · Faixa 4";
    taxaPadrao = faixa4.taxaBaseAa;
    subsidioEstimado = 0;
  } else {
    faixaMcmv = "SBPE · Caixa";
    taxaPadrao = Math.max(9.99, sbpe.taxaBaseAa - (input.cotistaFgts ? 0.25 : 0));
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
