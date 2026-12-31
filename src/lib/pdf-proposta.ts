"use client";

import { formatarMoeda } from "@/lib/format";
import { corHexSegura, escaparHtml } from "@/lib/seguranca";
import { AVISO_SIMULACAO_CONSORCIO } from "@/modules/consorcios/motor-pro";
import { AVISO_SIMULACAO_FINANCIAMENTO } from "@/modules/financiamento/motor-mcmv";

/** Abre uma janela de impressão timbrada (pronta para Salvar como PDF) com a proposta Caixa / MCMV. */
export function imprimirPropostaCaixaPdf(dados: {
  empresaNome?: string;
  corPrimaria?: string;
  clienteNome: string;
  empreendimentoNome?: string | null;
  faixaMcmv: string;
  taxaJurosAa: number;
  valorImovel: number;
  entrada: number;
  fgts: number;
  subsidio: number;
  valorFinanciado: number;
  prazoMeses: number;
  primeiraParcelaSac: number;
  ultimaParcelaSac: number;
  parcelaPrice: number;
  dicas?: string[];
  planoEntrada?: {
    sinal: number;
    qtdMensais: number;
    valorMensal: number;
    qtdIntermediarias: number;
    valorIntermediaria: number;
    chaves: number;
  } | null;
}): boolean {
  const w = window.open("", "_blank", "width=920,height=780");
  if (!w) return false;
  const cor = corHexSegura(dados.corPrimaria);
  const empresa = escaparHtml(dados.empresaNome || "NT CRM · Proposta Imobiliária");
  const cliente = escaparHtml(dados.clienteNome || "Cliente");
  const emp = dados.empreendimentoNome ? escaparHtml(dados.empreendimentoNome) : null;
  const dataHoje = new Date().toLocaleDateString("pt-BR");

  w.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Proposta Financiamento · ${cliente}</title>
  <style>
    * { box-sizing: border-box; }
    @page { size: A4; margin: 1.5cm; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #fff; }
    .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
    .hero { background: ${cor}; color: #fff; padding: 24px 28px; }
    .hero-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; opacity: 0.92; text-transform: uppercase; letter-spacing: .06em; font-weight: 700; }
    .badge { background: rgba(255,255,255,.22); padding: 4px 10px; border-radius: 999px; font-size: 11px; }
    .hero h1 { margin: 12px 0 4px; font-size: 24px; }
    .hero p { margin: 0; font-size: 13px; opacity: 0.92; }
    .body { padding: 24px 28px; display: grid; gap: 18px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc; }
    .card.destaque { border-color: ${cor}; background: #fff7f7; }
    .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: .04em; }
    .val { font-size: 20px; font-weight: 800; margin-top: 4px; }
    .sub { font-size: 11px; color: #64748b; margin-top: 3px; }
    .rodape { border-top: 1px solid #e2e8f0; padding: 14px 28px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; gap: 12px; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hero">
      <div class="hero-top">
        <span>${empresa}</span>
        <span class="badge">${escaparHtml(dados.faixaMcmv)} · ${dados.taxaJurosAa.toFixed(2)}% a.a.</span>
      </div>
      <h1>Proposta de Financiamento Imobiliário</h1>
      <p>Cliente: <strong>${cliente}</strong>${emp ? ` · Empreendimento: <strong>${emp}</strong>` : ""}</p>
    </div>
    <div class="body">
      <div class="grid">
        <div class="card destaque">
          <div class="label">1ª Parcela SAC (decrescente)</div>
          <div class="val">${formatarMoeda(dados.primeiraParcelaSac)}/mês</div>
          <div class="sub">Última parcela estimada: ${formatarMoeda(dados.ultimaParcelaSac)}/mês</div>
        </div>
        <div class="card">
          <div class="label">Parcela PRICE (fixa)</div>
          <div class="val">${formatarMoeda(dados.parcelaPrice)}/mês</div>
          <div class="sub">Prazo de ${dados.prazoMeses} meses (${Math.round(dados.prazoMeses / 12)} anos)</div>
        </div>
      </div>

      <div class="grid">
        <div class="card">
          <div class="label">Valor do Imóvel</div>
          <div class="val">${formatarMoeda(dados.valorImovel)}</div>
        </div>
        <div class="card">
          <div class="label">Valor Financiado</div>
          <div class="val">${formatarMoeda(dados.valorFinanciado)}</div>
        </div>
        <div class="card">
          <div class="label">Entrada + FGTS</div>
          <div class="val">${formatarMoeda(dados.entrada + dados.fgts)}</div>
          <div class="sub">Entrada ${formatarMoeda(dados.entrada)} · FGTS ${formatarMoeda(dados.fgts)}</div>
        </div>
        <div class="card">
          <div class="label">Subsídio Estimado MCMV</div>
          <div class="val" style="color:#059669">${formatarMoeda(dados.subsidio)}</div>
        </div>
      </div>
      ${
        dados.planoEntrada
          ? `<div class="card">
          <div class="label">Plano de Parcelamento da Entrada (Construtora)</div>
          <div class="sub" style="color:#0f172a;font-size:13px;margin-top:6px;">
            Sinal / Ato: <strong>${formatarMoeda(dados.planoEntrada.sinal)}</strong> ·
            <strong>${dados.planoEntrada.qtdMensais}x</strong> mensais de <strong>${formatarMoeda(dados.planoEntrada.valorMensal)}</strong>
            ${dados.planoEntrada.qtdIntermediarias > 0 ? ` · <strong>${dados.planoEntrada.qtdIntermediarias}x</strong> intermediárias de <strong>${formatarMoeda(dados.planoEntrada.valorIntermediaria)}</strong>` : ""}
            ${dados.planoEntrada.chaves > 0 ? ` · Chaves: <strong>${formatarMoeda(dados.planoEntrada.chaves)}</strong>` : ""}
          </div>
        </div>`
          : ""
      }
      ${
        dados.dicas && dados.dicas.length > 0
          ? `<div class="card" style="border-color:#f59e0b;background:#fffbeb;">
          <div class="label" style="color:#92400e;">Observações de Enquadramento</div>
          <div class="sub" style="color:#78350f;font-size:12px;margin-top:6px;">
            ${dados.dicas.map((d) => `<div>• ${escaparHtml(d)}</div>`).join("")}
          </div>
        </div>`
          : ""
      }
    </div>
    <div class="rodape">
      <span>${escaparHtml(AVISO_SIMULACAO_FINANCIAMENTO)}</span>
      <span>Emitido em ${dataHoje}</span>
    </div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  window.setTimeout(() => w.print(), 250);
  return true;
}

/** Abre uma janela de impressão timbrada (pronta para Salvar como PDF) com a proposta de Consórcio. */
export function imprimirPropostaConsorcioPdf(dados: {
  empresaNome?: string;
  corPrimaria?: string;
  clienteNome: string;
  administradora: string;
  categoria: string;
  valorCarta: number;
  creditoLiquido: number;
  prazoMeses: number;
  parcelaInicial: number;
  parcelaPosContemplacao: number;
  modoAdesao?: "PRIMEIRA" | "DILUIDA_2" | "DILUIDA_12" | "SEM_ADESAO";
  adesaoValor?: number;
  parcelaDiluida12?: number;
  parcelaBaseReduzida?: number;
  lanceTotal: number;
  desembolsoInicial?: number;
  taxaAdmPct: number;
  avisos?: string[];
}): boolean {
  const w = window.open("", "_blank", "width=920,height=780");
  if (!w) return false;
  const cor = corHexSegura(dados.corPrimaria);
  const empresa = escaparHtml(dados.empresaNome || "NT CRM · Proposta de Consórcio");
  const cliente = escaparHtml(dados.clienteNome || "Cliente");
  const dataHoje = new Date().toLocaleDateString("pt-BR");

  w.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Proposta Consórcio · ${cliente}</title>
  <style>
    * { box-sizing: border-box; }
    @page { size: A4; margin: 1.5cm; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #fff; }
    .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
    .hero { background: ${cor}; color: #fff; padding: 24px 28px; }
    .hero-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; opacity: 0.92; text-transform: uppercase; letter-spacing: .06em; font-weight: 700; }
    .badge { background: rgba(255,255,255,.22); padding: 4px 10px; border-radius: 999px; font-size: 11px; }
    .hero h1 { margin: 12px 0 4px; font-size: 24px; }
    .hero p { margin: 0; font-size: 13px; opacity: 0.92; }
    .body { padding: 24px 28px; display: grid; gap: 18px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc; }
    .card.destaque { border-color: ${cor}; background: #fff7f7; }
    .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: .04em; }
    .val { font-size: 20px; font-weight: 800; margin-top: 4px; }
    .sub { font-size: 11px; color: #64748b; margin-top: 3px; }
    .rodape { border-top: 1px solid #e2e8f0; padding: 14px 28px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; gap: 12px; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hero">
      <div class="hero-top">
        <span>${empresa}</span>
        <span class="badge">${escaparHtml(dados.administradora)} · ${escaparHtml(dados.categoria)}</span>
      </div>
      <h1>Proposta Estratégica de Consórcio</h1>
      <p>Cliente: <strong>${cliente}</strong> · Prazo de <strong>${dados.prazoMeses} meses</strong> · Taxa adm. ${dados.taxaAdmPct.toFixed(2)}%</p>
    </div>
    <div class="body">
      <div class="grid"${(dados.adesaoValor ?? 0) > 0 ? ' style="grid-template-columns: repeat(3, 1fr);"' : ""}>
        <div class="card destaque">
          <div class="label">${
            dados.modoAdesao === "DILUIDA_12" && (dados.adesaoValor ?? 0) > 0
              ? "1ª a 12ª Parcela (Diluída)"
              : dados.modoAdesao === "DILUIDA_2" && (dados.adesaoValor ?? 0) > 0
                ? "1ª e 2ª Parcelas (Adesão 50/50)"
                : "Parcela Inicial Estimada"
          }</div>
          <div class="val">${formatarMoeda(dados.parcelaInicial)}/mês</div>
          <div class="sub">Sem juros bancários · Planejamento inteligente</div>
        </div>
        ${
          (dados.adesaoValor ?? 0) > 0 && dados.parcelaDiluida12
            ? `<div class="card">
          <div class="label">${
            dados.modoAdesao === "DILUIDA_12"
              ? "13ª+ Sem Adesão"
              : dados.modoAdesao === "DILUIDA_2"
                ? "3ª+ Sem Adesão"
                : "Opção Diluída (1ª a 12ª)"
          }</div>
          <div class="val">${formatarMoeda(
            dados.modoAdesao === "DILUIDA_12" || dados.modoAdesao === "DILUIDA_2"
              ? (dados.parcelaBaseReduzida ?? dados.parcelaInicial)
              : dados.parcelaDiluida12,
          )}/mês</div>
          <div class="sub">Adesão total: ${formatarMoeda(dados.adesaoValor ?? 0)}</div>
        </div>`
            : ""
        }
        <div class="card">
          <div class="label">Parcela Pós-Contemplação</div>
          <div class="val">${formatarMoeda(dados.parcelaPosContemplacao)}/mês</div>
          <div class="sub">Após aplicação do lance planejado</div>
        </div>
      </div>

      <div class="grid">
        <div class="card">
          <div class="label">Carta de Crédito Contratada</div>
          <div class="val">${formatarMoeda(dados.valorCarta)}</div>
        </div>
        <div class="card">
          <div class="label">Crédito Líquido na Mão</div>
          <div class="val" style="color:#059669">${formatarMoeda(dados.creditoLiquido)}</div>
        </div>
        <div class="card">
          <div class="label">Desembolso Inicial (Lance próprio / Ágio)</div>
          <div class="val">${formatarMoeda(dados.desembolsoInicial ?? 0)}</div>
          <div class="sub">Lance planejado total: ${formatarMoeda(dados.lanceTotal)}</div>
        </div>
        <div class="card">
          <div class="label">Prazo Efetivo</div>
          <div class="val">${dados.prazoMeses} meses</div>
        </div>
      </div>
      ${
        dados.avisos && dados.avisos.length > 0
          ? `<div class="card" style="border-color:#f59e0b;background:#fffbeb;">
          <div class="label" style="color:#92400e;">Avisos da Simulação</div>
          <div class="sub" style="color:#78350f;font-size:12px;margin-top:6px;">
            ${dados.avisos.map((a) => `<div>• ${escaparHtml(a)}</div>`).join("")}
          </div>
        </div>`
          : ""
      }
    </div>
    <div class="rodape">
      <span>${escaparHtml(AVISO_SIMULACAO_CONSORCIO)}</span>
      <span>Emitido em ${dataHoje}</span>
    </div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  window.setTimeout(() => w.print(), 250);
  return true;
}
