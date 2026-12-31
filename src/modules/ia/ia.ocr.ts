import "server-only";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoPreCadastro, type Contexto } from "@/lib/scope";
import { abrirArquivo } from "@/lib/storage";
import { obterConsumoIAMes } from "./ia.service";

export type DadosOcrDocumento = {
  nome?: string | null;
  cpf?: string | null;
  rg?: string | null;
  nascimento?: string | null;
  rendaFamiliar?: number | null;
  endereco?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  profissao?: string | null;
};

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

/**
 * Executa OCR inteligente via Gemini em um documento anexado (imagem ou PDF) de um Pré-cadastro,
 * retornando os campos extraídos e aplicando automaticamente os campos vazios na ficha do cliente.
 */
export async function extrairEAplicarOcrDocumento(
  ctx: Contexto,
  preCadastroId: string,
  documentoId: string,
) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ErroNegocio("A leitura automática de documentos por IA não está ativada neste ambiente. Contate o suporte.");
  }

  const consumo = await obterConsumoIAMes(ctx.empresaId);
  if (consumo.cotaExcedida) {
    throw new ErroNegocio("Limite mensal de análises de IA do plano atingido.");
  }

  const [pc, doc] = await Promise.all([
    prisma.preCadastro.findFirst({
      where: { AND: [escopoPreCadastro(ctx), { id: preCadastroId }] },
      include: { pessoa: true },
    }),
    prisma.documento.findFirst({
      where: {
        id: documentoId,
        empresaId: ctx.empresaId,
        entidade: "PreCadastro",
        entidadeId: preCadastroId,
        excluidoEm: null,
      },
    }),
  ]);
  if (!pc || !doc) throw new ErroNegocio("Pasta ou documento não encontrado.");

  const mime = (doc.mimeType || "").toLowerCase();
  const suportado =
    mime.startsWith("image/") || mime === "application/pdf";
  if (!suportado) {
    throw new ErroNegocio("O OCR por IA aceita imagens (JPG/PNG/WebP) ou PDF.");
  }

  const arq = await abrirArquivo(doc.url);
  let bytes: Buffer;
  if ("redirecionar" in arq) {
    const resp = await fetch(arq.redirecionar);
    if (!resp.ok) throw new ErroNegocio("Não foi possível baixar o documento para análise.");
    bytes = Buffer.from(await resp.arrayBuffer());
  } else {
    bytes = arq.conteudo;
  }

  if (bytes.length > 8 * 1024 * 1024) {
    throw new ErroNegocio("Arquivo muito grande para OCR (máximo 8 MB).");
  }

  const prompt = `Você é um extrator OCR de documentos brasileiros (RG, CNH, holerite, comprovante de residência ou IRPF).
Extraia APENAS o que estiver claramente legível no documento e responda em JSON válido com as chaves:
{
  "nome": string ou null,
  "cpf": apenas 11 dígitos ou null,
  "rg": string ou null,
  "nascimento": "YYYY-MM-DD" ou null,
  "rendaFamiliar": numero decimal (ex: 4500.50) ou null,
  "endereco": string ou null,
  "bairro": string ou null,
  "cidade": string ou null,
  "uf": sigla de 2 letras maiúsculas ou null,
  "profissao": string ou null
}
Nunca invente valores. Se um campo não aparecer no documento, retorne null.`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: mime,
                  data: bytes.toString("base64"),
                },
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
    },
  );

  if (!resp.ok) {
    throw new ErroNegocio("Falha ao consultar a IA para leitura do documento. Tente novamente.");
  }

  const json = (await resp.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const texto = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!texto) throw new ErroNegocio("A IA não conseguiu extrair dados legíveis deste arquivo.");

  let extraido: DadosOcrDocumento;
  try {
    extraido = JSON.parse(texto) as DadosOcrDocumento;
  } catch {
    throw new ErroNegocio("Resposta inesperada da IA ao ler o documento.");
  }

  const camposAtualizados: string[] = [];
  const updatePessoa: Record<string, unknown> = {};

  const cpfLimpo = extraido.cpf?.replace(/\D/g, "") ?? "";
  if (cpfLimpo.length === 11 && !pc.pessoa.cpf) {
    updatePessoa.cpf = cpfLimpo;
    camposAtualizados.push("CPF");
  }
  if (extraido.rg?.trim() && !pc.pessoa.rg) {
    updatePessoa.rg = extraido.rg.trim().slice(0, 30);
    camposAtualizados.push("RG");
  }
  if (extraido.nascimento && /^\d{4}-\d{2}-\d{2}$/.test(extraido.nascimento) && !pc.pessoa.nascimento) {
    const dt = new Date(`${extraido.nascimento}T12:00:00Z`);
    if (!Number.isNaN(dt.getTime())) {
      updatePessoa.nascimento = dt;
      camposAtualizados.push("Nascimento");
    }
  }
  if (extraido.rendaFamiliar && extraido.rendaFamiliar > 0 && !pc.pessoa.rendaFamiliar) {
    updatePessoa.rendaFamiliar = extraido.rendaFamiliar;
    camposAtualizados.push("Renda");
  }
  if (extraido.endereco?.trim() && !pc.pessoa.endereco) {
    updatePessoa.endereco = extraido.endereco.trim().slice(0, 180);
    camposAtualizados.push("Endereço");
  }
  if (extraido.bairro?.trim() && !pc.pessoa.bairro) {
    updatePessoa.bairro = extraido.bairro.trim().slice(0, 80);
    camposAtualizados.push("Bairro");
  }
  if (extraido.cidade?.trim() && !pc.pessoa.cidade) {
    updatePessoa.cidade = extraido.cidade.trim().slice(0, 80);
    camposAtualizados.push("Cidade");
  }
  if (extraido.uf?.trim() && extraido.uf.trim().length === 2 && !pc.pessoa.uf) {
    updatePessoa.uf = extraido.uf.trim().toUpperCase();
    camposAtualizados.push("UF");
  }
  if (extraido.profissao?.trim() && !pc.pessoa.profissao) {
    updatePessoa.profissao = extraido.profissao.trim().slice(0, 100);
    camposAtualizados.push("Profissão");
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(updatePessoa).length > 0) {
      await tx.pessoa.update({
        where: { id: pc.pessoaId },
        data: updatePessoa,
      });
    }
    await tx.analiseIA.create({
      data: {
        empresaId: ctx.empresaId,
        usuarioId: ctx.usuarioId,
        tipo: "OCR_DOCUMENTO",
        provedor: "GEMINI_API",
        entrada: `Doc ${doc.tipo} (${doc.nomeArquivo})`,
        resultado: extraido as object,
      },
    });
  });

  return { extraido, camposAtualizados };
}
