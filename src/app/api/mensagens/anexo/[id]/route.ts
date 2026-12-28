import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { abrirArquivo, TIPOS_EXIBICAO_SEGURA } from "@/lib/storage";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) {
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  }

  const { id } = await params;
  const msg = await prisma.mensagem.findUnique({
    where: { id },
    select: {
      empresaId: true,
      anexoUrl: true,
      anexoNome: true,
      anexoTipo: true,
    },
  });

  if (!msg || !msg.anexoUrl) {
    return NextResponse.json({ erro: "Anexo não encontrado." }, { status: 404 });
  }

  if (!user.superAdmin && msg.empresaId !== user.empresaId) {
    return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
  }

  try {
    const aberto = await abrirArquivo(msg.anexoUrl);
    if ("redirecionar" in aberto) {
      return NextResponse.redirect(aberto.redirecionar);
    }
    const mime = (msg.anexoTipo ?? "").toLowerCase();
    const seguro = TIPOS_EXIBICAO_SEGURA.has(mime) || mime.startsWith("audio/");
    const disposicao = seguro ? "inline" : "attachment";
    return new NextResponse(new Uint8Array(aberto.conteudo), {
      status: 200,
      headers: {
        "Content-Type": seguro ? mime : "application/octet-stream",
        "Cache-Control": "private, max-age=300",
        "Content-Disposition": `${disposicao}; filename*=UTF-8''${encodeURIComponent(msg.anexoNome || "anexo")}`,
        "X-Content-Type-Options": "nosniff",
        ...(seguro ? {} : { "Content-Security-Policy": "sandbox; default-src 'none'" }),
      },
    });
  } catch {
    return NextResponse.json({ erro: "Não foi possível carregar o anexo." }, { status: 500 });
  }
}
