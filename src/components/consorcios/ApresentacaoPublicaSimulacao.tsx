"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Layers,
  Loader2,
  Maximize2,
  MessageCircle,
  Printer,
  ShieldCheck,
  Sparkles,
  Table2,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { registrarInteresseSimulacaoAction } from "@/app/actions/consorcio-pro";
import { formatarMoeda, linkWhatsApp } from "@/lib/format";
import {
  AVISO_SIMULACAO_CONSORCIO,
  calcularSimulacaoPro,
  KPIS_CREDIBILIDADE_PADRAO,
  TIPOS_BEM_CONSORCIO,
  type ParametrosSimulacaoPro,
  type SlideExtraApresentacao,
  type TipoBemConsorcio,
} from "@/modules/consorcios/motor-pro";
import { VisualComparativosPro } from "./VisualComparativosPro";

const INDICE_VOCE = 110;

// Permutação determinística (hidratação SSR segura) para espalhar organicamente os participantes no grid de 240 pontos
const RANK_PONTO_GRUPO: number[] = (() => {
  const outros: number[] = [];
  for (let i = 0; i < 240; i++) {
    if (i !== INDICE_VOCE) outros.push(i);
  }
  let seed = 9301;
  for (let i = outros.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    const tmp = outros[i];
    outros[i] = outros[j];
    outros[j] = tmp;
  }
  const rank = new Array<number>(240).fill(0);
  rank[INDICE_VOCE] = 0;
  for (let k = 0; k < outros.length; k++) {
    rank[outros[k]] = k + 1;
  }
  return rank;
})();

const MODALIDADES_FUNIL = [
  {
    id: 0,
    nome: "Sorteio",
    fracao: "todo o grupo",
    ativos: 240,
    etapa: "1 DE 4",
    resumo:
      "Todos os participantes ativos concorrem igualmente todo mês pela Loteria Federal — sem precisar ofertar nenhum valor adicional.",
    destaque: "Você já concorre desde a 1ª parcela paga com 100% da carta intacta.",
  },
  {
    id: 1,
    nome: "Lance Fixo 25%",
    fracao: "~50% do grupo",
    ativos: 120,
    etapa: "2 DE 4",
    resumo:
      "Disputam apenas quem oferta o lance fixo de 25% — que pode ser abatido usando o próprio lance embutido da carta, sem tirar dinheiro do bolso.",
    destaque: "Reduz pela metade o número de concorrentes usando a própria carta.",
  },
  {
    id: 2,
    nome: "Lance Fixo 50%",
    fracao: "~15% do grupo",
    ativos: 36,
    etapa: "3 DE 4",
    resumo:
      "Apenas uma pequena parcela do grupo consegue compor 50% de lance (somando embutido + recurso próprio ou FGTS para imóveis).",
    destaque: "Acelera drasticamente a contemplação com concorrência reduzida.",
  },
  {
    id: 3,
    nome: "Lance Livre",
    fracao: "~8% do grupo",
    ativos: 20,
    etapa: "4 DE 4",
    resumo:
      "Contemplação estratégica para quem tem pressa: você oferta o maior percentual na assembleia e leva a carta de forma previsível.",
    destaque: "Máxima previsibilidade para planejar a compra do bem no prazo desejado.",
  },
] as const;

const ICONES_CREDIBILIDADE = [Award, Users, TrendingUp, CheckCircle2, Building2, Sparkles] as const;

type SlideItem =
  | { id: "capa" | "credibilidade" | "funil" | "operacao" | "formas" | "propostas"; nome: string }
  | { id: `extra:${string}`; nome: string; extra: SlideExtraApresentacao };

export function ApresentacaoPublicaSimulacao({
  simulacao,
}: {
  simulacao: {
    tokenPublico?: string;
    nome: string;
    clienteNome: string;
    administradora: string;
    tipoBem: string;
    parametros: ParametrosSimulacaoPro;
    empresa: { nome: string; logoUrl: string | null; corPrimaria: string | null; whatsapp?: string | null };
    corretor: { nome: string; telefone: string | null; email: string | null };
    criadoEm: string;
  };
}) {
  const p = simulacao.parametros;
  const resultado = calcularSimulacaoPro(p);
  const cor =
    p.corApresentacao && /^#[0-9a-fA-F]{6}$/.test(p.corApresentacao)
      ? p.corApresentacao
      : simulacao.empresa.corPrimaria && /^#[0-9a-fA-F]{6}$/.test(simulacao.empresa.corPrimaria)
        ? simulacao.empresa.corPrimaria
        : "#CFA456";
  const ehVirtus = simulacao.empresa.nome.toLowerCase().includes("virtus");
  const logoExibicao = ehVirtus ? "/brand/emblema-virtus.svg" : simulacao.empresa.logoUrl;
  const kpisEfetivos =
    p.kpisCredibilidade && p.kpisCredibilidade.length > 0
      ? p.kpisCredibilidade
      : KPIS_CREDIBILIDADE_PADRAO;
  const extras = p.slidesExtras ?? [];
  const extrasPos = (pos: SlideExtraApresentacao["posicao"]): SlideItem[] =>
    extras
      .filter((e) => e.posicao === pos && e.titulo.trim())
      .map((e) => ({ id: `extra:${e.id}` as const, nome: e.titulo, extra: e }));

  const [modoVisao, setModoVisao] = useState<"PASSO_A_PASSO" | "PAGINA_UNICA">(p.modoApresentacao);

  // Modal de boas-vindas & consentimento LGPD
  const [modalConsentAberto, setModalConsentAberto] = useState(p.mostrarModalBoasVindas !== false);
  const [aceiteLgpd, setAceiteLgpd] = useState(false);
  const [aceiteEstimativa, setAceiteEstimativa] = useState(false);

  // Slides ativos conforme módulos ligados + slides personalizados extras
  const slides: SlideItem[] = [
    { id: "capa", nome: "Introdução" },
    ...(p.mostrarCredibilidade !== false && kpisEfetivos.length > 0 ? [{ id: "credibilidade" as const, nome: "Credibilidade" }] : []),
    ...extrasPos("APOS_CREDIBILIDADE"),
    ...(p.mostrarEducativo ? [{ id: "funil" as const, nome: "Como você chega ao seu crédito" }] : []),
    ...(p.mostrarLinhaDoTempo !== false ? [{ id: "operacao" as const, nome: "Resumo da operação" }] : []),
    ...extrasPos("APOS_OPERACAO"),
    { id: "formas", nome: "Por que adquirir um consórcio?" },
    ...extrasPos("ANTES_PROPOSTA"),
    ...(p.ofertaFinal === "TRIPLA" ? [{ id: "propostas" as const, nome: "Escolha sua proposta" }] : []),
  ];

  const [slideIdx, setSlideIdx] = useState(0);
  const [funilIdx, setFunilIdx] = useState(0);
  const [subviewComparacao, setSubviewComparacao] = useState<null | "FINANCIAMENTO" | "AVISTA" | "EXTRAS">(null);
  const [etapaFin, setEtapaFin] = useState<0 | 1 | 2>(0);
  const [tabelaFin, setTabelaFin] = useState<"PRICE" | "SAC">("PRICE");
  const [cetComIncc, setCetComIncc] = useState(false);
  const [perfilOportunidade, setPerfilOportunidade] = useState<"CONSERVADOR" | "MODERADO">("CONSERVADOR");

  // Modal flutuante Tabela & Gráfico
  const [modalTabelaAberto, setModalTabelaAberto] = useState(false);
  const [abaModalTabela, setAbaModalTabela] = useState<"tabela" | "grafico">("tabela");
  const [interesseRegistrado, setInteresseRegistrado] = useState<{
    nivel: string;
    valorCredito: number;
    parcelaInicial: number;
    waUrl: string | null;
  } | null>(null);
  const [registrandoInteresse, startInteresseTransition] = useTransition();

  const telefoneWhatsEfetivo = simulacao.corretor.telefone || simulacao.empresa.whatsapp || null;

  const slideAtual = slides[Math.min(slideIdx, slides.length - 1)] ?? slides[0];
  const slideAnterior = slideIdx > 0 ? slides[slideIdx - 1] : null;
  const inicioSlideRef = useRef<number>(0);

  // Item 30: Rastreio de tempo por slide + Item 31: Atalhos de teclado (← / → / F tela cheia)
  useEffect(() => {
    inicioSlideRef.current = Date.now();
    const nomeSlide = slideAtual.nome;
    const token = simulacao.tokenPublico;
    return () => {
      if (!token || !inicioSlideRef.current) return;
      const segs = Math.round((Date.now() - inicioSlideRef.current) / 1000);
      if (segs >= 2) {
        void fetch(`/api/simulacao/${encodeURIComponent(token)}/slide`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slide: nomeSlide, segundos: segs }),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [slideAtual.nome, simulacao.tokenPublico]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (modalConsentAberto || modalTabelaAberto) return;
      if (e.key === "ArrowRight") setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setSlideIdx((i) => Math.max(0, i - 1));
      else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) {
        if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
        else void document.exitFullscreen?.().catch(() => {});
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalConsentAberto, modalTabelaAberto, slides.length]);
  const mesContemp =
    p.modo === "CONTEMPLADO"
      ? 1
      : Math.max(1, Math.min(Math.round(p.mesContemplacao || 1), Math.max(1, resultado.tabelaMensal.length)));
  const linhaContemp = resultado.tabelaMensal[Math.max(0, mesContemp - 1)];
  const creditoAtualizadoContemp = linhaContemp?.creditoAtualizado ?? resultado.creditoTotal;
  const valorizacaoContemp = Math.max(0, creditoAtualizadoContemp - resultado.creditoTotal);
  // 6.1: Lê sempre do motor (nunca recalcula p.lanceEmbutidoPct no cliente — evita divergir em CONTEMPLADO ou SORTEIO)
  const embutidoContemp = p.modo === "CONTEMPLADO" ? 0 : (linhaContemp?.embutido ?? resultado.lanceEmbutidoValor);
  const creditoLiquidoContemp =
    p.modo === "CONTEMPLADO"
      ? resultado.creditoLiquido
      : p.estrategiaPosLance === "REDUZIR_CREDITO"
        ? resultado.creditoLiquido
        : Math.max(0, creditoAtualizadoContemp - embutidoContemp);
  const totalPagoAteContemp = linhaContemp?.totalPagoAcumulado ?? resultado.parcelaInicial * mesContemp;
  const parcelasRestantesPos = Math.max(1, resultado.prazoEfetivo - mesContemp);

  const fin = resultado.comparativos.financiamento;
  const finTotal = tabelaFin === "PRICE" ? fin.priceTotalPago : fin.sacTotalPago;
  const finJuros = tabelaFin === "PRICE" ? fin.priceJuros : fin.sacJuros;
  const consorcioTotalComparativo = cetComIncc ? resultado.totalPagoComIncc : resultado.totalPago;
  const economiaFin = finTotal - consorcioTotalComparativo;
  const economiaPct = finTotal > 0 ? (economiaFin / finTotal) * 100 : 0;

  // 6.3: Taxa média ao ano vinda do motor (não chamada de CET nem comparada como equivalente a juros compostos)
  const taxaMediaSemIncc = resultado.taxaMediaAnualSemIncc;
  const taxaMediaComIncc = resultado.taxaMediaAnualComIncc;

  // Custo de oportunidade (entrada aplicada em renda fixa)
  const taxaOpAa = perfilOportunidade === "CONSERVADOR" ? p.rendaFixaAa : p.rendaFixaAa + 2.5;
  const rendimentoEntrada = fin.entrada * (Math.pow(1 + taxaOpAa / 100, p.financiamentoPrazoMeses / 12) - 1);
  const custoRealConsorcio = Math.max(0, consorcioTotalComparativo - rendimentoEntrada * 0.25);

  function abrirWhatsApp(msgExtra?: string) {
    const msg =
      (msgExtra ??
        `Olá ${simulacao.corretor.nome}! Analisei minha simulação de consórcio (${simulacao.administradora} · ${formatarMoeda(resultado.creditoTotal)}) e tenho interesse em avançar!`) +
      `\n\n_${AVISO_SIMULACAO_CONSORCIO}_`;
    const url = linkWhatsApp(telefoneWhatsEfetivo, msg);
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else if (simulacao.corretor.email) {
      window.open(
        `mailto:${simulacao.corretor.email}?subject=${encodeURIComponent(
          `Interesse na proposta: ${simulacao.nome}`,
        )}&body=${encodeURIComponent(msg)}`,
        "_self",
      );
    }
  }

  function escolherOferta(nivel: string, valorCredito: number, parcelaInicial: number) {
    const msg = `Olá ${simulacao.corretor.nome}! Escolhi a proposta ${nivel} (${formatarMoeda(valorCredito)} · 1ª parcela ${formatarMoeda(parcelaInicial)}) na simulação "${simulacao.nome}". Vamos avançar!`;
    const waUrl = linkWhatsApp(telefoneWhatsEfetivo, msg);
    setInteresseRegistrado({ nivel, valorCredito, parcelaInicial, waUrl });

    if (simulacao.tokenPublico) {
      startInteresseTransition(async () => {
        await registrarInteresseSimulacaoAction(simulacao.tokenPublico!, {
          nivel,
        }).catch(() => {});
      });
    }

    if (waUrl) {
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  }

  function avancar() {
    setSubviewComparacao(null);
    setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
  }

  function voltar() {
    if (subviewComparacao) {
      setSubviewComparacao(null);
      return;
    }
    setSlideIdx((i) => Math.max(0, i - 1));
  }

  // Gráfico cumulativo Financiamento x Consórcio (Etapa 2)
  const pontosCumulativo = Array.from({ length: 24 }, (_, idx) => {
    const mes = Math.max(1, Math.round(((idx + 1) / 24) * Math.max(p.financiamentoPrazoMeses, resultado.prazoEfetivo)));
    const finAcum = fin.entrada + (finTotal - fin.entrada) * Math.min(1, mes / Math.max(1, p.financiamentoPrazoMeses));
    const consLinha = resultado.tabelaMensal[Math.min(mes - 1, resultado.tabelaMensal.length - 1)];
    const consAcum = consLinha
      ? cetComIncc
        ? consLinha.totalPagoAcumulado
        : consLinha.totalPagoSemIncc
      : cetComIncc
        ? resultado.totalPagoComIncc
        : resultado.totalPago;
    return { mes, finAcum, consAcum };
  });
  const maxCum = Math.max(1, ...pontosCumulativo.map((x) => Math.max(x.finAcum, x.consAcum)));

  // Modo Página Única (clássico + imprimível)
  if (modoVisao === "PAGINA_UNICA") {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <div className="h-1 w-full" style={{ backgroundColor: cor }} />
        <header className="no-print sticky top-0 z-30 border-b bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-3">
              {logoExibicao && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={logoExibicao} alt={simulacao.empresa.nome} className="h-8 w-auto object-contain" />
              )}
              <span className="text-sm font-bold">{simulacao.empresa.nome}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModoVisao("PASSO_A_PASSO")}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-slate-100"
              >
                <Layers className="size-3.5" /> Modo Slides
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-slate-100"
              >
                <Printer className="size-3.5" /> PDF / Imprimir
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8">
          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: cor }}>
              Proposta Personalizada · {simulacao.administradora}
            </p>
            <h1 className="mt-1 text-2xl font-bold">{simulacao.nome}</h1>
            <p className="text-sm text-slate-500">
              Preparada para <strong>{simulacao.clienteNome}</strong> por {simulacao.corretor.nome}
            </p>
          </div>
          <VisualComparativosPro
            parametros={p}
            resultado={resultado}
            onEscolherOferta={(nivel, credito, parcela) =>
              abrirWhatsApp(
                `Olá ${simulacao.corretor.nome}! Escolhi a opção ${nivel} (${formatarMoeda(credito)}, parcela inicial ${formatarMoeda(parcela)}) na simulação "${simulacao.nome}".`,
              )
            }
          />
        </main>
      </div>
    );
  }

  const modFunil = MODALIDADES_FUNIL[funilIdx];
  const iniciaisConsultor = simulacao.corretor.nome
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className="flex min-h-dvh flex-col text-slate-900 antialiased"
      style={{
        background: `linear-gradient(135deg, ${cor}12 0%, #f8fafc 45%, ${cor}0d 100%)`,
      }}
    >
      {/* Faixa superior 3px na cor da marca */}
      <div className="h-[3px] w-full shrink-0" style={{ backgroundColor: cor }} />

      {/* Modal de Boas-Vindas & Aceite LGPD */}
      {modalConsentAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="text-center">
              <div
                className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl text-white"
                style={{ backgroundColor: cor }}
              >
                <Sparkles className="size-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Bem-vindo à sua simulação!</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Olá <strong className="text-slate-900">{simulacao.clienteNome}</strong>!{" "}
                <strong className="text-slate-900">{simulacao.corretor.nome}</strong> preparou uma análise personalizada para você.
              </p>
            </div>

            <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-900">
              <p className="font-semibold">O que você encontrará:</p>
              <p className="mt-0.5 text-sky-800">
                Uma análise completa com comparações, projeções de contemplação e recomendações personalizadas para seu perfil.
              </p>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-slate-600">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={aceiteLgpd}
                  onChange={(e) => setAceiteLgpd(e.target.checked)}
                  className="mt-0.5 size-4 rounded-full accent-violet-600"
                />
                <span>Autorizo o uso dos meus dados de visualização para atendimento personalizado (LGPD).</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={aceiteEstimativa}
                  onChange={(e) => setAceiteEstimativa(e.target.checked)}
                  className="mt-0.5 size-4 rounded-full accent-violet-600"
                />
                <span>Entendo que esta simulação é uma projeção estimativa e não representa garantia de contemplação.</span>
              </label>
            </div>

            <button
              type="button"
              disabled={!aceiteLgpd || !aceiteEstimativa}
              onClick={() => setModalConsentAberto(false)}
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
              style={{ backgroundColor: cor }}
            >
              Começar análise <ArrowRight className="size-4" />
            </button>
            <p className="mt-3 text-center text-[10px] text-slate-400">
              Simulação estimativa sujeita às regras da administradora ({simulacao.administradora}).
            </p>
          </div>
        </div>
      )}

      {/* Cabeçalho persistente (64px) com Logo, Stepper de pontos e Consultor */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            {logoExibicao ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={logoExibicao} alt={simulacao.empresa.nome} className="h-8 w-auto object-contain" />
            ) : (
              <div
                className="flex size-8 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                style={{ backgroundColor: cor }}
              >
                {simulacao.empresa.nome.slice(0, 2).toUpperCase()}
              </div>
            )}
            <span className="hidden text-sm font-bold text-slate-800 sm:inline">{simulacao.empresa.nome}</span>
          </div>

          {/* Stepper central */}
          <div className="flex items-center">
            {slides.map((s, i) => {
              const ativo = i === slideIdx;
              const concluido = i < slideIdx;
              return (
                <div key={s.id} className="flex items-center">
                  <button
                    type="button"
                    title={s.nome}
                    onClick={() => {
                      setSubviewComparacao(null);
                      setSlideIdx(i);
                    }}
                    className="flex items-center justify-center rounded-full transition-all"
                    style={{
                      width: ativo ? 14 : 10,
                      height: ativo ? 14 : 10,
                      backgroundColor: ativo || concluido ? cor : "#cbd5e1",
                      boxShadow: ativo ? `0 0 0 4px ${cor}28` : undefined,
                    }}
                  />
                  {i < slides.length - 1 && (
                    <div
                      className="mx-1.5 h-[2px] w-5 sm:w-8"
                      style={{ backgroundColor: i < slideIdx ? cor : "#e2e8f0" }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Consultor + botões rápidos */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
                else void document.exitFullscreen?.().catch(() => {});
              }}
              title="Modo Apresentação ao Vivo (Tela Cheia — tecla F)"
              className="hidden items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 md:inline-flex"
            >
              <Maximize2 className="size-3" /> Ao vivo
            </button>
            <button
              type="button"
              onClick={() => setModoVisao("PAGINA_UNICA")}
              title="Ver tudo em página única / imprimir PDF"
              className="hidden items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 md:inline-flex"
            >
              <Printer className="size-3" /> PDF
            </button>
            <div className="flex items-center gap-2">
              <span className="hidden text-xs font-bold uppercase tracking-wide text-slate-700 sm:inline">
                {simulacao.corretor.nome}
              </span>
              <div
                className="flex size-8 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: cor }}
              >
                {iniciaisConsultor}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Palco Central (Stage Card branco com brilho suave da marca) */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-6">
        <div
          className="relative w-full rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 md:p-10"
          style={{
            boxShadow: `0 2px 8px ${cor}14, 0 12px 36px ${cor}24, 0 0 0 1px ${cor}12`,
          }}
        >
          {/* Botão Voltar no topo esquerdo do card */}
          {(slideAnterior || subviewComparacao) && (
            <button
              type="button"
              onClick={voltar}
              className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="size-3.5" />
              {subviewComparacao ? slideAtual.nome : slideAnterior?.nome}
            </button>
          )}

          {/* ─────────── SLIDE 1: CAPA / INTRODUÇÃO ─────────── */}
          {slideAtual.id === "capa" && (
            <div className="grid items-center gap-8 py-4 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="space-y-4">
                <div className="flex size-28 items-center justify-center rounded-2xl border border-slate-200 bg-slate-950 p-4 shadow-md">
                  {logoExibicao ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={logoExibicao} alt={simulacao.empresa.nome} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-2xl font-extrabold text-white">{simulacao.empresa.nome.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <p className="text-lg font-extrabold uppercase tracking-wide text-slate-900">{simulacao.corretor.nome}</p>
                  <p className="text-sm font-medium text-slate-500">{simulacao.empresa.nome}</p>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <span className="h-8 w-1 rounded-full" style={{ backgroundColor: cor }} />
                  <p className="font-serif text-base italic text-slate-600">
                    {p.taglineConsultor || "Focado em planejamento patrimonial"}
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
                  style={{ borderTopWidth: 4, borderTopColor: cor }}
                >
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: cor }}>
                    Simulação preparada para
                  </p>
                  <h1 className="mt-1.5 text-3xl font-extrabold capitalize text-slate-900">{simulacao.clienteNome}</h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {simulacao.nome} · {TIPOS_BEM_CONSORCIO[simulacao.tipoBem as TipoBemConsorcio] ?? simulacao.tipoBem} ({simulacao.administradora})
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-white p-4 text-sm text-slate-600">
                  <p className="font-semibold text-slate-800">
                    {p.fraseCapa || "Vamos iniciar sua simulação personalizada de consórcio."}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Em poucos passos você verá como funciona a contemplação, a linha do tempo do seu crédito e o comparativo real com financiamento.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={avancar}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-lg transition-opacity hover:opacity-95"
                  style={{ backgroundColor: cor }}
                >
                  Começar Simulação <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          )}

          {/* ─────────── SLIDE 2: CREDIBILIDADE ─────────── */}
          {slideAtual.id === "credibilidade" && (
            <div className="grid items-center gap-8 lg:grid-cols-[0.75fr_1.25fr]">
              <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
                <div className="flex size-32 items-center justify-center rounded-2xl border border-slate-200 bg-slate-950 p-5 shadow-md">
                  {logoExibicao ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={logoExibicao} alt={simulacao.empresa.nome} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-3xl font-extrabold text-white">{simulacao.empresa.nome.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <p className="mt-4 font-serif text-lg italic text-slate-600">
                  “{p.fraseCredibilidade || "Seu próximo grande passo começa aqui."}”
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Por que confiar em nós</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Números que comprovam nossa experiência, transparência e compromisso com a sua contemplação.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {kpisEfetivos.map((k, idx) => {
                    const Icon = ICONES_CREDIBILIDADE[idx % ICONES_CREDIBILIDADE.length];
                    return (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <div
                          className="mb-2 inline-flex size-8 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: cor }}
                        >
                          <Icon className="size-4" />
                        </div>
                        <p className="text-xl font-extrabold text-slate-900">
                          {k.valor}{" "}
                          <span style={{ color: cor }}>{k.unidade}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{k.label}</p>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={avancar}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95"
                  style={{ backgroundColor: cor }}
                >
                  Continuar <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          )}

          {/* ─────────── SLIDE 3: FUNIL INTERATIVO DE CONTEMPLAÇÃO ─────────── */}
          {slideAtual.id === "funil" && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Como você chega ao seu crédito</h2>
                <span
                  className="mt-2 inline-block rounded-full px-4 py-1 text-xs font-semibold text-white"
                  style={{ backgroundColor: cor }}
                >
                  A cada forma de contemplação, menos gente disputa com você
                </span>
              </div>

              <div className="grid items-stretch gap-5 lg:grid-cols-2">
                {/* Matriz de pontos (240 participantes) */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800">Seu grupo</span>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2.5 rounded-full bg-red-500" /> Você
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2.5 rounded-full bg-slate-700" /> Disputam com você
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2.5 rounded-full bg-slate-300" /> Fora desta disputa
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-20 gap-1.5 py-2">
                    {Array.from({ length: 240 }).map((_, idx) => {
                      const ehVoce = idx === INDICE_VOCE;
                      const disputa = RANK_PONTO_GRUPO[idx] < modFunil.ativos;
                      return (
                        <span
                          key={idx}
                          className="aspect-square rounded-full transition-colors duration-300"
                          style={{
                            backgroundColor: ehVoce ? "#ef4444" : disputa ? "#334155" : "#e2e8f0",
                            transform: ehVoce ? "scale(1.3)" : undefined,
                            boxShadow: ehVoce ? "0 0 0 3px rgba(239,68,68,0.28)" : undefined,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Card explicativo da modalidade selecionada */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: cor }}>
                        {modFunil.etapa}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
                        {modFunil.fracao}
                      </span>
                    </div>
                    <h3 className="mt-2 text-2xl font-extrabold text-slate-900">{modFunil.nome}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{modFunil.resumo}</p>
                  </div>
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
                    ✓ {modFunil.destaque}
                  </div>
                </div>
              </div>

              {/* Funil interativo clicável */}
              <div className="space-y-2">
                <p className="text-center text-xs text-slate-500">
                  Clique em cada etapa do funil para ver a concorrência diminuir:
                </p>
                <div className="grid gap-2 sm:grid-cols-4">
                  {MODALIDADES_FUNIL.map((m, idx) => {
                    const ativo = idx === funilIdx;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setFunilIdx(idx)}
                        className="rounded-xl border px-3 py-3 text-left transition-all"
                        style={{
                          borderColor: ativo ? cor : "#e2e8f0",
                          backgroundColor: ativo ? `${cor}14` : "#ffffff",
                          boxShadow: ativo ? `0 0 0 2px ${cor}33` : undefined,
                        }}
                      >
                        <p className="text-xs font-bold text-slate-900">{m.nome}</p>
                        <p className="text-[11px] font-medium" style={{ color: ativo ? cor : "#64748b" }}>
                          {m.fracao}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={avancar}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95"
                style={{ backgroundColor: cor }}
              >
                Resumo da operação <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          {/* ─────────── SLIDE 4: RESUMO DA OPERAÇÃO (LINHA DO TEMPO) ─────────── */}
          {slideAtual.id === "operacao" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Resumo da Operação</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Do que você contrata hoje ao que acontece na contemplação estimada.
                </p>
              </div>

              {/* Estágio 1: HOJE */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
                  HOJE · o que você contrata
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Crédito contratado</p>
                    <p className="text-2xl font-extrabold tabular-nums text-slate-900">{formatarMoeda(resultado.creditoTotal)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Prazo</p>
                    <p className="text-2xl font-extrabold tabular-nums text-slate-900">{resultado.prazoEfetivo} meses</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      {p.modo === "CONTEMPLADO"
                        ? "Desembolso inicial (ágio + transf.)"
                        : resultado.lanceEmbutidoValor > 0
                          ? "Lance embutido planejado"
                          : "Desembolso inicial"}
                    </p>
                    <p className="text-2xl font-extrabold tabular-nums text-slate-900">
                      {formatarMoeda(
                        p.modo === "CONTEMPLADO"
                          ? resultado.desembolsoInicial
                          : resultado.lanceEmbutidoValor > 0
                            ? resultado.lanceEmbutidoValor
                            : resultado.desembolsoInicial,
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Conector da linha do tempo */}
              <div className="flex justify-center">
                <span
                  className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-sm"
                  style={{ backgroundColor: cor }}
                >
                  <Calendar className="size-3.5" /> daqui a {mesContemp} {mesContemp === 1 ? "mês" : "meses"}
                </span>
              </div>

              {/* Estágio 2: NA CONTEMPLAÇÃO */}
              <div className="space-y-3 rounded-2xl border-2 bg-white p-5" style={{ borderColor: `${cor}55` }}>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: cor }}>
                  NO MÊS {mesContemp} · contemplação estimada
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-xs text-slate-500">Crédito atualizado (INCC {p.correcaoAnualPct}% a.a.)</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                      {formatarMoeda(creditoAtualizadoContemp)}
                    </p>
                    {valorizacaoContemp > 0 && (
                      <p className="mt-0.5 text-xs font-semibold text-emerald-600">
                        +{formatarMoeda(valorizacaoContemp)} de correção do crédito
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-xs text-slate-500">Lance embutido no mês {mesContemp}</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                      {formatarMoeda(embutidoContemp)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Abatido da própria carta (sem sair do bolso)</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">Total pago até aqui</p>
                    <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                      {formatarMoeda(totalPagoAteContemp)}
                    </p>
                    <p className="text-[11px] text-slate-500">até o mês {mesContemp}</p>
                  </div>
                  <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/80 p-4">
                    <p className="text-xs font-semibold text-emerald-800">Você recebe no mês {mesContemp}</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700">
                      {formatarMoeda(creditoLiquidoContemp)}
                    </p>
                    <p className="text-[11px] font-medium text-emerald-700">Crédito líquido na mão para compra à vista</p>
                  </div>
                </div>
                {resultado.avisos.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    {resultado.avisos.map((av, idx) => (
                      <p key={idx}>• {av}</p>
                    ))}
                  </div>
                )}

                {p.modo !== "CONTEMPLADO" && resultado.adesaoValor > 0 ? (
                  <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-3">
                    <div
                      className={
                        resultado.modoAdesao === "PRIMEIRA" || resultado.modoAdesao === "DILUIDA_2"
                          ? "rounded-lg border bg-white p-3 shadow-xs"
                          : "rounded-lg p-3"
                      }
                      style={
                        resultado.modoAdesao === "PRIMEIRA" || resultado.modoAdesao === "DILUIDA_2"
                          ? { borderColor: `${cor}66` }
                          : undefined
                      }
                    >
                      <p className="text-xs text-slate-500">
                        {resultado.modoAdesao === "DILUIDA_2"
                          ? "1ª e 2ª parcelas (adesão 50/50)"
                          : "1ª parcela (adesão cheia)"}
                      </p>
                      <p
                        className="mt-0.5 text-xl font-extrabold tabular-nums"
                        style={{
                          color:
                            resultado.modoAdesao === "PRIMEIRA" || resultado.modoAdesao === "DILUIDA_2"
                              ? cor
                              : "#0f172a",
                        }}
                      >
                        {formatarMoeda(
                          resultado.modoAdesao === "DILUIDA_2"
                            ? resultado.parcelaDiluida2
                            : resultado.parcelaAdesaoCheia,
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {resultado.modoAdesao === "DILUIDA_2"
                          ? `3ª+ s/ adesão: ${formatarMoeda(resultado.parcelaBaseReduzida)}${resultado.seguroMensal > 0 ? ` · s/ seg: ${formatarMoeda(resultado.parcelaDiluida2SemSeguro)}` : ""}`
                          : `redutor ${p.redutorParcelaPct}% + adesão ${p.taxaAdesaoPct}% (${formatarMoeda(resultado.adesaoValor)})${resultado.seguroMensal > 0 ? ` · s/ seg: ${formatarMoeda(resultado.parcelaAdesaoCheiaSemSeguro)}` : ""}`}
                      </p>
                    </div>
                    <div
                      className={
                        resultado.modoAdesao === "DILUIDA_12"
                          ? "rounded-lg border-2 bg-white p-3 shadow-xs"
                          : "rounded-lg border border-dashed border-slate-300 bg-white/70 p-3"
                      }
                      style={resultado.modoAdesao === "DILUIDA_12" ? { borderColor: cor } : undefined}
                    >
                      <p className="text-xs text-slate-500">
                        Parcela diluída (1ª a {resultado.mesesDiluida12}ª)
                      </p>
                      <p
                        className="mt-0.5 text-xl font-extrabold tabular-nums"
                        style={{ color: cor }}
                      >
                        {formatarMoeda(resultado.parcelaDiluida12)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {resultado.seguroMensal > 0 ? `s/ seg: ${formatarMoeda(resultado.parcelaDiluida12SemSeguro)} · ` : `+${formatarMoeda(resultado.adesaoDiluidaMensal)}/mês · `}
                        {resultado.mesesAposDiluida12}x seguintes: {formatarMoeda(resultado.parcelaBaseReduzida)}
                      </p>
                    </div>
                    <div className="rounded-lg p-3">
                      <p className="text-xs text-slate-500">Parcela pós-contemplação ({parcelasRestantesPos}x)</p>
                      <p className="mt-0.5 text-xl font-extrabold tabular-nums text-slate-900">
                        {formatarMoeda(resultado.parcelaPosContemplacao)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {resultado.seguroMensal > 0
                          ? `s/ seg: ${formatarMoeda(resultado.parcelaPosContemplacaoSemSeguro)}`
                          : "após contemplação estimada"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-500">Parcela inicial (com redutor {p.redutorParcelaPct}%)</p>
                      <p className="text-xl font-extrabold tabular-nums" style={{ color: cor }}>
                        {formatarMoeda(resultado.parcelaInicial)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Parcela pós-contemplação ({parcelasRestantesPos}x)</p>
                      <p className="text-xl font-extrabold tabular-nums text-slate-900">
                        {formatarMoeda(resultado.parcelaPosContemplacao)}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={avancar}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95"
                style={{ backgroundColor: cor }}
              >
                Por que adquirir um consórcio? <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          {/* ─────────── SLIDE 5: FORMAS DE COMPRAR + SUB-VIEW FINANCIAMENTO X CONSÓRCIO ─────────── */}
          {slideAtual.id === "formas" && subviewComparacao === null && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Formas de Comprar um Bem</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Para adquirir um bem, existem três caminhos possíveis — compare cada um:
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {/* Card Financiamento */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Financiamento</h3>
                    <p className="text-xs text-slate-500">Crédito imediato com juros bancários</p>
                    <ul className="mt-4 space-y-2 text-xs">
                      <li className="flex items-center gap-2 text-red-600"><XCircle className="size-4 shrink-0" /> Juros altos ({p.financiamentoJurosAa}% a.a.)</li>
                      <li className="flex items-center gap-2 text-red-600"><XCircle className="size-4 shrink-0" /> Burocracia na aprovação</li>
                      <li className="flex items-center gap-2 text-red-600"><XCircle className="size-4 shrink-0" /> Entrada elevada ({p.financiamentoEntradaPct}%)</li>
                      <li className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="size-4 shrink-0" /> Compra imediata</li>
                    </ul>
                  </div>
                  {p.comparativos.financiamento ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEtapaFin(0);
                        setSubviewComparacao("FINANCIAMENTO");
                      }}
                      className="mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      Ver Comparação <ArrowRight className="size-3.5" />
                    </button>
                  ) : (
                    <div className="mt-5 rounded-xl bg-slate-100 py-2.5 text-center text-xs text-slate-400">Não habilitado</div>
                  )}
                </div>

                {/* Card À Vista */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">À Vista</h3>
                    <p className="text-xs text-slate-500">Pagamento integral imediato</p>
                    <ul className="mt-4 space-y-2 text-xs">
                      <li className="flex items-center gap-2 text-red-600"><XCircle className="size-4 shrink-0" /> Fica sem liquidez / reserva</li>
                      <li className="flex items-center gap-2 text-red-600"><XCircle className="size-4 shrink-0" /> Perde rentabilidade ({p.rendaFixaAa}% a.a.)</li>
                      <li className="flex items-center gap-2 text-red-600"><XCircle className="size-4 shrink-0" /> Demora para juntar o capital</li>
                      <li className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="size-4 shrink-0" /> Sem juros e sem burocracia</li>
                    </ul>
                  </div>
                  {p.comparativos.compraAVista ? (
                    <button
                      type="button"
                      onClick={() => setSubviewComparacao("AVISTA")}
                      className="mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      Ver Comparação <ArrowRight className="size-3.5" />
                    </button>
                  ) : (
                    <div className="mt-5 rounded-xl bg-slate-100 py-2.5 text-center text-xs text-slate-400">Não disponível</div>
                  )}
                </div>

                {/* Card Consórcio (Recomendado) */}
                <div
                  className="relative flex flex-col justify-between rounded-2xl border-2 bg-white p-5 shadow-md"
                  style={{ borderColor: cor }}
                >
                  <span
                    className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: cor }}
                  >
                    Recomendado
                  </span>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Consórcio</h3>
                    <p className="text-xs text-slate-500">Planejamento inteligente sem juros</p>
                    <ul className="mt-4 space-y-2 text-xs">
                      <li className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="size-4 shrink-0" /> Sem juros (apenas taxa adm)</li>
                      <li className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="size-4 shrink-0" /> Sem entrada obrigatória</li>
                      <li className="flex items-center gap-2 text-emerald-700">
                        <CheckCircle2 className="size-4 shrink-0" />{" "}
                        {resultado.modoAdesao === "DILUIDA_12" && resultado.adesaoValor > 0
                          ? `Parcelas 1ª–${resultado.mesesDiluida12}ª diluídas (${formatarMoeda(resultado.parcelaDiluida12)})`
                          : resultado.adesaoValor > 0
                            ? `Reduzidas (${formatarMoeda(resultado.parcelaInicial)} · diluída 12x: ${formatarMoeda(resultado.parcelaDiluida12)})`
                            : `Parcelas reduzidas (${formatarMoeda(resultado.parcelaInicial)})`}
                      </li>
                      <li className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="size-4 shrink-0" /> Baixa burocracia e poder à vista</li>
                    </ul>
                  </div>
                  {(p.comparativos.vendaCarta || p.comparativos.patrimonial || p.comparativos.quitacaoFinanciamento || p.comparativos.alugarMaisConsorcio) && (
                    <button
                      type="button"
                      onClick={() => setSubviewComparacao("EXTRAS")}
                      className="mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors hover:opacity-90"
                      style={{ borderColor: cor, color: cor }}
                    >
                      Ver análises patrimoniais <ArrowRight className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={slideIdx < slides.length - 1 ? avancar : () => abrirWhatsApp()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95"
                style={{ backgroundColor: cor }}
              >
                {slideIdx < slides.length - 1 ? "Finalizar e ver propostas" : "Quero avançar no WhatsApp"} <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          {/* ─────────── SUB-VIEW: FINANCIAMENTO x CONSÓRCIO (3 ETAPAS ESTILO SIMULAPROX) ─────────── */}
          {slideAtual.id === "formas" && subviewComparacao === "FINANCIAMENTO" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
                    <Landmark className="size-5" style={{ color: cor }} /> Financiamento × Consórcio
                  </h2>
                  <p className="text-xs text-slate-500">
                    Etapa {etapaFin + 1} de 3 · {etapaFin === 0 ? "Comparativo de Custos" : etapaFin === 1 ? "Evolução Cumulativa: Total Pago" : "Custo de Oportunidade"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border bg-slate-100 p-0.5 text-xs">
                    {(["PRICE", "SAC"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTabelaFin(t)}
                        className="rounded-md px-3 py-1 font-bold transition-colors"
                        style={tabelaFin === t ? { backgroundColor: cor, color: "#fff" } : { color: "#475569" }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={etapaFin === 0}
                      onClick={() => setEtapaFin((e) => Math.max(0, e - 1) as 0 | 1 | 2)}
                      className="rounded-lg border p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={etapaFin === 2}
                      onClick={() => setEtapaFin((e) => Math.min(2, e + 1) as 0 | 1 | 2)}
                      className="rounded-lg border p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Barra interna de 3 etapas */}
              <div className="grid grid-cols-3 gap-2">
                {["1. Custos lado a lado", "2. Gráfico acumulado", "3. Custo de oportunidade"].map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setEtapaFin(idx as 0 | 1 | 2)}
                    className="rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold transition-all"
                    style={{
                      borderColor: etapaFin === idx ? cor : "#e2e8f0",
                      backgroundColor: etapaFin === idx ? `${cor}14` : "#f8fafc",
                      color: etapaFin === idx ? cor : "#64748b",
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Etapa 1: Lado a lado + CET + Economia */}
              {etapaFin === 0 && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 border-t-4 border-t-red-500 bg-white p-5">
                      <p className="text-base font-extrabold text-red-600">Financiamento {tabelaFin}</p>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500">Crédito</span>
                          <p className="font-bold text-slate-900">{formatarMoeda(resultado.creditoLiquido)}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Juros (a.a.)</span>
                          <p className="font-bold text-red-600">{p.financiamentoJurosAa.toFixed(2)}%</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Entrada ({p.financiamentoEntradaPct}%)</span>
                          <p className="font-bold text-slate-900">{formatarMoeda(fin.entrada)}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">{tabelaFin === "PRICE" ? "Parcela fixa" : "1ª parcela"}</span>
                          <p className="font-bold text-slate-900">
                            {formatarMoeda(tabelaFin === "PRICE" ? fin.priceParcela : fin.sacPrimeiraParcela)}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Prazo</span>
                          <p className="font-bold text-slate-900">{p.financiamentoPrazoMeses} m</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Juros pagos</span>
                          <p className="font-bold text-red-600">{formatarMoeda(finJuros)}</p>
                        </div>
                      </div>
                      <div className="mt-4 border-t pt-3">
                        <span className="text-xs text-slate-500">Custo total</span>
                        <p className="text-2xl font-extrabold tabular-nums text-red-600">{formatarMoeda(finTotal)}</p>
                      </div>
                    </div>

                    <div
                      className="rounded-2xl border border-slate-200 border-t-4 bg-white p-5"
                      style={{ borderTopColor: cor }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-base font-extrabold" style={{ color: cor }}>Consórcio</p>
                        <button
                          type="button"
                          onClick={() => setCetComIncc((v) => !v)}
                          className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Taxa média/ano {cetComIncc ? `c/ INCC: ${taxaMediaComIncc.toFixed(2)}%` : `s/ INCC: ${taxaMediaSemIncc.toFixed(2)}%`}
                        </button>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500">Crédito líquido</span>
                          <p className="font-bold text-slate-900">{formatarMoeda(resultado.creditoLiquido)}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Taxa média ao ano</span>
                          <p className="font-bold text-emerald-600">
                            {(cetComIncc ? taxaMediaComIncc : taxaMediaSemIncc).toFixed(2)}% a.a.
                          </p>
                          <span className="block text-[10px] text-slate-400">média simples (≠ juros compostos)</span>
                        </div>
                        <div>
                          <span className="text-slate-500">
                            {p.modo === "CONTEMPLADO" ? "Desembolso (ágio + transf.)" : "Desembolso inicial"}
                          </span>
                          <p className="font-bold text-slate-900">{formatarMoeda(resultado.desembolsoInicial)}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">
                            {resultado.modoAdesao === "DILUIDA_12" && resultado.adesaoValor > 0
                              ? `1ª a ${resultado.mesesDiluida12}ª parcela`
                              : "1ª parcela"}
                          </span>
                          <p className="font-bold text-slate-900">{formatarMoeda(resultado.parcelaInicial)}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Prazo</span>
                          <p className="font-bold text-slate-900">{resultado.prazoEfetivo} m</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Taxas totais</span>
                          <p className="font-bold text-slate-900">{formatarMoeda(resultado.totalTaxas)}</p>
                        </div>
                        {resultado.adesaoValor > 0 && p.modo !== "CONTEMPLADO" && (
                          <div className="col-span-2">
                            <span className="text-slate-500">
                              {resultado.modoAdesao === "DILUIDA_12" ? "13ª parcela em diante" : `Diluída 1ª–${resultado.mesesDiluida12}ª`}
                            </span>
                            <p className="font-bold text-slate-900">
                              {formatarMoeda(
                                resultado.modoAdesao === "DILUIDA_12" ? resultado.parcelaBaseReduzida : resultado.parcelaDiluida12,
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="mt-4 border-t pt-3">
                        <span className="text-xs text-slate-500">
                          Custo total ({cetComIncc ? `c/ INCC ${p.correcaoAnualPct}% a.a.` : "valores de hoje · sem INCC"})
                        </span>
                        <p className="text-2xl font-extrabold tabular-nums text-emerald-600">
                          {formatarMoeda(consorcioTotalComparativo)}
                        </p>
                        {resultado.totalReajusteIncc > 0 && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {cetComIncc
                              ? `Sem INCC (valores de hoje): ${formatarMoeda(resultado.totalPago)}`
                              : `Projetado c/ INCC ${p.correcaoAnualPct}% a.a.: ${formatarMoeda(resultado.totalPagoComIncc)}`}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-600 px-5 py-4 text-white shadow-md">
                    <div>
                      <p className="text-xs font-medium opacity-90">Economia estimada com o consórcio vs. {tabelaFin}</p>
                      <p className="text-2xl font-extrabold tabular-nums">{formatarMoeda(economiaFin)}</p>
                    </div>
                    <span className="rounded-full bg-white/20 px-3.5 py-1.5 text-sm font-extrabold">
                      {economiaPct.toFixed(1)}% mais barato
                    </span>
                  </div>
                </div>
              )}

              {/* Etapa 2: Gráfico Cumulativo SVG */}
              {etapaFin === 1 && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800">
                      Evolução Cumulativa: Total Pago ({tabelaFin} {p.financiamentoPrazoMeses}m vs Consórcio {resultado.prazoEfetivo}m ·{" "}
                      {cetComIncc ? `c/ INCC ${p.correcaoAnualPct}%` : "valores de hoje · sem INCC"})
                    </span>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 text-red-600 font-semibold">
                        <span className="h-0.5 w-4 bg-red-500" /> Financiamento
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 font-semibold">
                        <span className="h-0.5 w-4 bg-emerald-500" /> Consórcio
                      </span>
                    </div>
                  </div>
                  <svg viewBox="0 0 640 230" className="h-56 w-full">
                    <polyline
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="3"
                      strokeDasharray="6 4"
                      points={pontosCumulativo
                        .map((pt, i) => `${30 + (i / 23) * 580},${205 - (pt.finAcum / maxCum) * 180}`)
                        .join(" ")}
                    />
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="3"
                      points={pontosCumulativo
                        .map((pt, i) => `${30 + (i / 23) * 580},${205 - (pt.consAcum / maxCum) * 180}`)
                        .join(" ")}
                    />
                    <text x="30" y="224" fontSize="10" fill="#64748b">Mês 1</text>
                    <text x="560" y="224" fontSize="10" fill="#64748b">
                      Mês {Math.max(p.financiamentoPrazoMeses, resultado.prazoEfetivo)}
                    </text>
                  </svg>
                </div>
              )}

              {/* Etapa 3: Custo de Oportunidade */}
              {etapaFin === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      Ao invés de descapitalizar <strong>{formatarMoeda(fin.entrada)}</strong> como entrada do financiamento, veja o efeito mantendo esse capital investido a <strong>{taxaOpAa.toFixed(1)}% a.a.</strong>:
                    </p>
                    <div className="inline-flex rounded-lg border bg-slate-100 p-0.5 text-xs">
                      {(["CONSERVADOR", "MODERADO"] as const).map((pf) => (
                        <button
                          key={pf}
                          type="button"
                          onClick={() => setPerfilOportunidade(pf)}
                          className="rounded-md px-3 py-1 font-bold"
                          style={perfilOportunidade === pf ? { backgroundColor: cor, color: "#fff" } : { color: "#475569" }}
                        >
                          {pf === "CONSERVADOR" ? "Conservador" : "Moderado"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600">
                    <p className="font-bold text-slate-800">Como funciona</p>
                    <p className="mt-1">
                      Você preserva sua liquidez rendendo juros compostos enquanto paga parcelas menores no consórcio. Rendimento estimado da entrada no período: <strong className="text-emerald-700">{formatarMoeda(rendimentoEntrada)}</strong>.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
                      <p className="text-xs text-slate-500">Custo total Financiamento</p>
                      <p className="mt-1 text-xl font-extrabold text-red-600">{formatarMoeda(finTotal)}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="text-xs text-slate-500">Custo real Consórcio</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900">{formatarMoeda(custoRealConsorcio)}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                      <p className="text-xs font-semibold text-emerald-800">Economia total</p>
                      <p className="mt-1 text-xl font-extrabold text-emerald-700">
                        {formatarMoeda(Math.max(0, finTotal - custoRealConsorcio))}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─────────── SUB-VIEW: À VISTA ou ANÁLISES EXTRAS ─────────── */}
          {slideAtual.id === "formas" && (subviewComparacao === "AVISTA" || subviewComparacao === "EXTRAS") && (
            <div className="space-y-4">
              <VisualComparativosPro
                parametros={p}
                resultado={resultado}
                onEscolherOferta={(nivel, credito, parcela) =>
                  abrirWhatsApp(
                    `Olá ${simulacao.corretor.nome}! Escolhi a opção ${nivel} (${formatarMoeda(credito)}, parcela ${formatarMoeda(parcela)}).`,
                  )
                }
              />
            </div>
          )}

          {/* ─────────── SLIDE PERSONALIZADO EXTRA ─────────── */}
          {"extra" in slideAtual && (
            <div className="space-y-6">
              <div>
                {slideAtual.extra.subtitulo && (
                  <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: cor }}>
                    {slideAtual.extra.subtitulo}
                  </p>
                )}
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  {slideAtual.extra.titulo}
                </h2>
              </div>

              <div className={slideAtual.extra.imagemUrl ? "grid items-center gap-6 lg:grid-cols-2" : ""}>
                <div className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-sm leading-relaxed text-slate-700">
                  {slideAtual.extra.conteudo}
                </div>
                {slideAtual.extra.imagemUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={slideAtual.extra.imagemUrl}
                    alt={slideAtual.extra.titulo}
                    className="max-h-72 w-full rounded-2xl border border-slate-200 object-cover shadow-md"
                  />
                )}
              </div>

              {slideAtual.extra.destaque && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                  ✓ {slideAtual.extra.destaque}
                </div>
              )}

              <button
                type="button"
                onClick={slideIdx < slides.length - 1 ? avancar : () => abrirWhatsApp()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95"
                style={{ backgroundColor: cor }}
              >
                Continuar <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          {/* ─────────── SLIDE FINAL: ESCOLHA SUA PROPOSTA (OFERTA TRIPLA) ─────────── */}
          {slideAtual.id === "propostas" && (
            <div className="space-y-6">
              <div className="text-center">
                <span
                  className="inline-block rounded-full px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-white"
                  style={{ backgroundColor: cor }}
                >
                  Escolha sua proposta
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  Qual crédito combina com você?
                </h2>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {resultado.ofertaTripla.map((of) => {
                  const destaque = of.nivel === "Recomendado";
                  return (
                    <div
                      key={of.nivel}
                      className="relative flex flex-col justify-between rounded-2xl border-2 bg-white p-6 transition-shadow hover:shadow-lg"
                      style={{ borderColor: destaque ? cor : "#e2e8f0" }}
                    >
                      {destaque && (
                        <span
                          className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                          style={{ backgroundColor: cor }}
                        >
                          ✓ Sua simulação · Recomendado
                        </span>
                      )}
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{of.nivel}</p>
                        <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
                          {formatarMoeda(of.creditoTotal)}
                        </p>
                        <p className="mt-1 text-sm font-semibold" style={{ color: cor }}>
                          {resultado.modoAdesao === "DILUIDA_12" && resultado.adesaoValor > 0
                            ? `1ª a ${resultado.mesesDiluida12}ª ${formatarMoeda(of.parcelaDiluida12)}/mês`
                            : resultado.modoAdesao === "DILUIDA_2" && resultado.adesaoValor > 0
                              ? `1ª e 2ª ${formatarMoeda(of.parcelaInicial)}/mês`
                              : `1ª parcela ${formatarMoeda(of.parcelaInicial)}/mês`}
                        </p>
                        {resultado.adesaoValor > 0 && p.modo !== "CONTEMPLADO" && (
                          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                            {resultado.modoAdesao === "DILUIDA_12"
                              ? `13ª+ s/ adesão: ${formatarMoeda(of.parcelaBaseReduzida)}/mês`
                              : resultado.modoAdesao === "DILUIDA_2"
                                ? `3ª+ s/ adesão: ${formatarMoeda(of.parcelaBaseReduzida)}/mês`
                                : `ou diluída 1ª–${resultado.mesesDiluida12}ª: ${formatarMoeda(of.parcelaDiluida12)}/mês`}
                          </p>
                        )}
                        <p className="mt-3 text-xs text-slate-500">
                          {of.nivel === "Essencial"
                            ? "Comece com tranquilidade e parcela leve."
                            : of.nivel === "Recomendado"
                              ? "O valor ideal calculado para o seu objetivo."
                              : "Acelere sua construção de patrimônio."}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={registrandoInteresse}
                        onClick={() => escolherOferta(of.nivel, of.creditoTotal, of.parcelaInicial)}
                        className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-95 disabled:opacity-60"
                        style={
                          destaque
                            ? { backgroundColor: cor, color: "#fff" }
                            : { border: `1px solid ${cor}`, color: cor, backgroundColor: "#fff" }
                        }
                      >
                        {registrandoInteresse && interesseRegistrado?.nivel === of.nivel ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <>
                            Tenho interesse <ArrowRight className="size-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {interesseRegistrado && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-sm font-bold text-emerald-900">
                        Interesse registrado no plano {interesseRegistrado.nivel}!
                      </p>
                      <p className="mt-0.5 text-emerald-800">
                        <strong>{simulacao.corretor.nome}</strong> acabou de ser notificado sobre sua escolha (
                        {formatarMoeda(interesseRegistrado.valorCredito)} · 1ª parcela{" "}
                        {formatarMoeda(interesseRegistrado.parcelaInicial)}) e falará com você em breve.
                      </p>
                    </div>
                  </div>
                  {interesseRegistrado.waUrl && (
                    <a
                      href={interesseRegistrado.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="size-4" /> Abrir WhatsApp agora
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 border-t pt-4 text-xs text-slate-500">
                <span>Dúvidas? Fale com</span>
                <strong className="text-slate-800">{simulacao.corretor.nome}</strong>
                {telefoneWhatsEfetivo ? (
                  <button
                    type="button"
                    onClick={() => abrirWhatsApp()}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline"
                  >
                    <MessageCircle className="size-3.5" /> {telefoneWhatsEfetivo}
                  </button>
                ) : simulacao.corretor.email ? (
                  <a
                    href={`mailto:${simulacao.corretor.email}`}
                    className="font-semibold text-slate-700 hover:underline"
                  >
                    · {simulacao.corretor.email}
                  </a>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Rodapé persistente */}
      <footer className="no-print border-t border-slate-200/80 bg-white/80 py-3 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4">
          <span className="font-semibold text-slate-700">{simulacao.empresa.nome}</span>
          <span className="font-mono font-bold text-slate-700">
            {slideIdx + 1} / {slides.length}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-600" />
            <span className="hidden sm:inline">{simulacao.corretor.nome}</span>
          </span>
        </div>
      </footer>

      {/* Botão flutuante "Ver Tabela" (estilo SimulaProX) */}
      {p.mostrarTabelaGrafico !== false && slideIdx >= 2 && (
        <button
          type="button"
          onClick={() => setModalTabelaAberto(true)}
          className="no-print fixed bottom-14 right-5 z-40 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold text-white shadow-xl transition-transform hover:scale-105"
          style={{ backgroundColor: cor }}
        >
          <Table2 className="size-4" /> Ver Tabela
        </button>
      )}

      {/* Modal Tabela Detalhada & Gráfico */}
      {modalTabelaAberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalTabelaAberto(false);
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-900">Tabela e Gráfico</h3>
                {resultado.totalReajusteIncc > 0 && (
                  <div className="inline-flex rounded-lg border bg-slate-100 p-0.5 text-xs">
                    {([false, true] as const).map((v) => (
                      <button
                        key={String(v)}
                        type="button"
                        onClick={() => setCetComIncc(v)}
                        className="rounded-md px-2.5 py-1 font-semibold"
                        style={cetComIncc === v ? { backgroundColor: cor, color: "#fff" } : { color: "#475569" }}
                      >
                        {v ? "Com INCC" : "Sem INCC"}
                      </button>
                    ))}
                  </div>
                )}
                <div className="inline-flex rounded-lg border bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setAbaModalTabela("tabela")}
                    className="inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold"
                    style={abaModalTabela === "tabela" ? { backgroundColor: cor, color: "#fff" } : { color: "#475569" }}
                  >
                    <Table2 className="size-3.5" /> Tabela
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaModalTabela("grafico")}
                    className="inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold"
                    style={abaModalTabela === "grafico" ? { backgroundColor: cor, color: "#fff" } : { color: "#475569" }}
                  >
                    <BarChart3 className="size-3.5" /> Gráfico
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalTabelaAberto(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-5">
              {abaModalTabela === "tabela" ? (
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr className="border-b">
                      <th className="py-2 pr-3">Mês</th>
                      <th className="py-2 pr-3 text-right">Parcela</th>
                      <th className="py-2 pr-3 text-right">Crédito Atualizado</th>
                      <th className="py-2 pr-3 text-right">Total Pago</th>
                      <th className="py-2 text-right">Saldo Devedor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {resultado.tabelaMensal.map((l) => {
                      const ehContemp = l.mes === mesContemp;
                      const ehReajuste = !ehContemp && l.mes > 1 && l.mes % (p.periodoReajusteMeses || 12) === 1;
                      return (
                        <tr
                          key={l.mes}
                          className={
                            ehContemp
                              ? "bg-emerald-50 font-semibold text-emerald-900"
                              : ehReajuste
                                ? "bg-amber-50/70"
                                : ""
                          }
                        >
                          <td className="py-2 pr-3">
                            Mês {l.mes}
                            {ehContemp && (
                              <span className="ml-1.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">Contemplação</span>
                            )}
                            {ehReajuste && (
                              <span className="ml-1.5 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] text-white">Reajuste</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-right">{formatarMoeda(cetComIncc ? l.parcela : l.parcelaSemIncc)}</td>
                          <td className="py-2 pr-3 text-right">{formatarMoeda(l.creditoAtualizado)}</td>
                          <td className="py-2 pr-3 text-right">{formatarMoeda(cetComIncc ? l.totalPagoAcumulado : l.totalPagoSemIncc)}</td>
                          <td className="py-2 text-right">{formatarMoeda(l.saldoDevedor)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Evolução das Parcelas Mensais ({resultado.tabelaMensal.length} meses)
                  </p>
                  <svg viewBox="0 0 640 240" className="h-60 w-full">
                    {(() => {
                      const maxP = Math.max(1, ...resultado.tabelaMensal.map((x) => (cetComIncc ? x.parcela : x.parcelaSemIncc)));
                      const pts = resultado.tabelaMensal
                        .filter((_, idx) => idx % Math.max(1, Math.floor(resultado.tabelaMensal.length / 48)) === 0)
                        .map(
                          (x, idx, arr) =>
                            `${24 + (idx / Math.max(1, arr.length - 1)) * 592},${215 - ((cetComIncc ? x.parcela : x.parcelaSemIncc) / maxP) * 190}`,
                        )
                        .join(" ");
                      return <polyline fill="none" stroke={cor} strokeWidth="3" points={pts} />;
                    })()}
                  </svg>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Check className="size-3.5 text-emerald-600" /> Mostra a transição da parcela reduzida para a parcela pós-contemplação e os reajustes anuais.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <footer className="mx-auto max-w-4xl px-4 pb-6 text-center text-[11px] text-slate-500">
        {AVISO_SIMULACAO_CONSORCIO}
      </footer>
    </div>
  );
}
