import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { obterDefinicaoPlano } from "@/modules/saas/planos.regras";
import {
  extrairDadosDocumentoHeuristica,
  qualificarMensagemHeuristica,
  type DadosDocumentoIA,
  type QualificacaoLeadIA,
} from "./ia.extrator";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

function inicioMesAtualUTC(): Date {
  const agora = new Date();
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 0, 0, 0));
}

export interface ConsumoIAMes {
  planoNome: string;
  usadasMes: number;
  limiteMes: number;
  cotaExcedida: boolean;
  modelo: string;
}

/** Calcula o consumo mensal de chamadas generativas (Gemini) da empresa para proteger a margem (fair use). */
export async function obterConsumoIAMes(empresaId: string): Promise<ConsumoIAMes> {
  const [empresa, usadasMes] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: empresaId }, select: { plano: true } }),
    prisma.analiseIA.count({
      where: {
        empresaId,
        provedor: "GEMINI_API",
        criadoEm: { gte: inicioMesAtualUTC() },
      },
    }),
  ]);
  const plano = obterDefinicaoPlano(empresa?.plano ?? "teste");
  return {
    planoNome: plano.nome,
    usadasMes,
    limiteMes: plano.limiteAnalisesIAMes,
    cotaExcedida: usadasMes >= plano.limiteAnalisesIAMes,
    modelo: GEMINI_MODEL,
  };
}

async function chamarGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function analisarAtendimentoLeadIA(ctx: Contexto, mensagem: string) {
  const texto = mensagem.trim();
  if (texto.length < 5) throw new ErroNegocio("Informe a mensagem do lead para qualificação.");

  const consumo = await obterConsumoIAMes(ctx.empresaId);

  const prompt = `Você é um SDR imobiliário brasileiro. Analise a mensagem abaixo e retorne APENAS JSON com as chaves:
{ "intencao": "COMPRA_IMEDIATA"|"VISITA"|"SIMULACAO"|"DUVIDA", "urgencia": "ALTA"|"MEDIA"|"BAIXA", "tipologiaDesejada": string|null, "rendaEstimada": number|null, "possuiFgts": boolean, "resumo": string, "respostaSugerida": string }
Mensagem do cliente: """${texto}"""`;

  const viaGemini = consumo.cotaExcedida ? null : await chamarGeminiJson<QualificacaoLeadIA>(prompt);
  const provedor = viaGemini ? "GEMINI_API" : "LOCAL_HEURISTICO";
  const resultado = viaGemini ?? qualificarMensagemHeuristica(texto);

  await prisma.analiseIA.create({
    data: {
      empresaId: ctx.empresaId,
      tipo: "ATENDIMENTO_LEAD",
      provedor,
      entrada: texto.slice(0, 2000),
      resultado: resultado as unknown as Prisma.InputJsonValue,
      usuarioId: ctx.usuarioId,
    },
  });

  return { provedor, resultado, cotaExcedida: consumo.cotaExcedida };
}

export async function lerDocumentoIA(ctx: Contexto, textoDocumento: string) {
  const texto = textoDocumento.trim();
  if (texto.length < 10) throw new ErroNegocio("Cole o texto do documento para extração.");

  const consumo = await obterConsumoIAMes(ctx.empresaId);

  const prompt = `Extraia os dados cadastrais do documento imobiliário abaixo e retorne APENAS JSON com as chaves:
{ "tipoDocumento": "COMPROVANTE_RENDA"|"EXTRATO_FGTS"|"IDENTIFICACAO"|"COMPROVANTE_RESIDENCIA"|"OUTRO", "nome": string|null, "cpf": string|null, "rendaMensal": number|null, "telefone": string|null, "email": string|null, "dataDetectada": string|null }
Texto do documento: """${texto}"""`;

  const viaGemini = consumo.cotaExcedida ? null : await chamarGeminiJson<DadosDocumentoIA>(prompt);
  const provedor = viaGemini ? "GEMINI_API" : "LOCAL_HEURISTICO";
  const resultado = viaGemini ?? extrairDadosDocumentoHeuristica(texto);

  await prisma.analiseIA.create({
    data: {
      empresaId: ctx.empresaId,
      tipo: "LEITURA_DOCUMENTO",
      provedor,
      entrada: texto.slice(0, 2000),
      resultado: resultado as unknown as Prisma.InputJsonValue,
      usuarioId: ctx.usuarioId,
    },
  });

  return { provedor, resultado, cotaExcedida: consumo.cotaExcedida };
}

export async function listarAnalisesIA(ctx: Contexto) {
  return prisma.analiseIA.findMany({
    where: { empresaId: ctx.empresaId },
    include: { usuario: { select: { nome: true } } },
    orderBy: { criadoEm: "desc" },
    take: 20,
  });
}

/** Gera uma descrição comercial persuasiva para anúncio de imóvel usando Gemini (respeitando cota mensal) ou template local. */
export async function gerarDescricaoImovelIA(
  ctx: Contexto,
  dados: {
    titulo: string;
    tipo: string;
    finalidade: string;
    bairro: string;
    cidade: string;
    uf: string;
    quartos?: number;
    vagas?: number;
    areaUtil?: number;
    valorVenda?: number;
    valorLocacao?: number;
  },
) {
  const consumo = await obterConsumoIAMes(ctx.empresaId);
  const prompt = `Você é um copywriter imobiliário brasileiro. Crie uma descrição vendedora, clara e elegante (máximo 450 caracteres, sem markdown) para portais (ZAP/VivaReal/OLX) e retorne APENAS JSON: { "descricao": string }.
Dados do imóvel: ${JSON.stringify(dados)}`;

  const viaGemini = consumo.cotaExcedida ? null : await chamarGeminiJson<{ descricao: string }>(prompt);
  const provedor = viaGemini?.descricao ? "GEMINI_API" : "LOCAL_HEURISTICO";

  const detalhes = [
    dados.quartos ? `${dados.quartos} quarto(s)` : null,
    dados.areaUtil ? `${dados.areaUtil} m² de área útil` : null,
    dados.vagas ? `${dados.vagas} vaga(s) de garagem` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const descricaoLocal = `Excelente ${dados.tipo.toLowerCase()} em ${dados.bairro}, ${dados.cidade}/${dados.uf.toUpperCase()}! ${dados.titulo}${detalhes ? ` contando com ${detalhes}` : ""}. Localização privilegiada, ótima iluminação natural e pronto para morar ou investir. Agende sua visita hoje mesmo e confira as condições facilitadas!`;

  const descricao = viaGemini?.descricao?.trim() || descricaoLocal;

  await prisma.analiseIA.create({
    data: {
      empresaId: ctx.empresaId,
      tipo: "DESCRICAO_IMOVEL",
      provedor,
      entrada: `${dados.titulo} · ${dados.bairro}/${dados.cidade}`.slice(0, 2000),
      resultado: { descricao } as unknown as Prisma.InputJsonValue,
      usuarioId: ctx.usuarioId,
    },
  });

  return { provedor, descricao, cotaExcedida: consumo.cotaExcedida };
}
