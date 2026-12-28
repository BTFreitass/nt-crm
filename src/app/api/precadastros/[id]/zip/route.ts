import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { abrirArquivo } from "@/lib/storage";
import { criarZipBuffer } from "@/lib/zip";

function limparNomeArquivo(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

/** Baixa todos os documentos ativos de um Pré-cadastro empacotados em um único arquivo .ZIP. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return NextResponse.json({ erro: "Faça login." }, { status: 401 });

  const pc = await prisma.preCadastro.findFirst({
    where: { id, empresaId: u.empresaId },
    select: {
      id: true,
      corretorId: true,
      correspondenteId: true,
      corretor: { select: { imobiliariaId: true } },
      pessoa: { select: { nome: true } },
    },
  });
  if (!pc) return NextResponse.json({ erro: "Pré-cadastro não encontrado." }, { status: 404 });

  const ehSuperAdmin = Boolean(u.superAdmin);
  const perfis = u.perfis ?? [];
  const podeVer =
    ehSuperAdmin ||
    perfis.includes("GESTOR") ||
    perfis.includes("COORDENADOR") ||
    (perfis.includes("CORRESPONDENTE") && Boolean(u.correspondenteId) && pc.correspondenteId === u.correspondenteId) ||
    (perfis.includes("IMOBILIARIA") && Boolean(u.imobiliariaId) && pc.corretor.imobiliariaId === u.imobiliariaId) ||
    pc.corretorId === u.id;
  if (!podeVer) return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });

  const docs = await prisma.documento.findMany({
    where: {
      empresaId: u.empresaId,
      entidade: "PreCadastro",
      entidadeId: pc.id,
      excluidoEm: null,
    },
    orderBy: { criadoEm: "asc" },
  });

  if (docs.length === 0) {
    return NextResponse.json({ erro: "Esta pasta não possui documentos anexados." }, { status: 404 });
  }

  const entradas: Array<{ nome: string; dados: Buffer }> = [];
  const usados = new Set<string>();

  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    try {
      const arq = await abrirArquivo(d.url);
      let dados: Buffer;
      if ("redirecionar" in arq) {
        const resp = await fetch(arq.redirecionar);
        if (!resp.ok) continue;
        dados = Buffer.from(await resp.arrayBuffer());
      } else {
        dados = arq.conteudo;
      }

      const prefixo = String(i + 1).padStart(2, "0");
      const tipoLimpo = limparNomeArquivo(d.tipo || "Documento");
      const nomeOrig = limparNomeArquivo(d.nomeArquivo || "arquivo");
      let nomeFinal = `${prefixo}_${tipoLimpo}_${nomeOrig}`;
      if (usados.has(nomeFinal)) {
        nomeFinal = `${prefixo}_${i}_${nomeOrig}`;
      }
      usados.add(nomeFinal);
      entradas.push({ nome: nomeFinal, dados });
    } catch {
      // Ignora arquivo inacessível individualmente para não bloquear o restante da pasta
    }
  }

  if (entradas.length === 0) {
    return NextResponse.json({ erro: "Não foi possível ler os arquivos da pasta." }, { status: 500 });
  }

  const zip = criarZipBuffer(entradas);
  const nomeZip = `Pasta_${limparNomeArquivo(pc.pessoa.nome || pc.id)}.zip`;

  return new NextResponse(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${nomeZip}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
