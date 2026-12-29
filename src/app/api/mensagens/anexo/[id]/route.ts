import { NextResponse } from "next/server";
import type { Perfil } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { abrirArquivo, TIPOS_EXIBICAO_SEGURA } from "@/lib/storage";
import { exigirAcessoEntidade } from "@/modules/documentos/documentos.service";
import { extrairParticipantesDireto } from "@/modules/mensagens/direto-chave";

const ENTIDADES_ACESSO = new Set(["PreCadastro", "Reserva", "Repasse"]);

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
      entidade: true,
      entidadeId: true,
      autorId: true,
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

  if (msg.entidade === "ErroSistema") {
    if (!user.superAdmin && msg.autorId !== user.id) {
      return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
    }
  } else if (msg.entidade === "Direto") {
    const participantes = extrairParticipantesDireto(msg.entidadeId);
    if (!participantes || !participantes.includes(user.id) || msg.empresaId !== user.empresaId) {
      return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
    }
  } else if (ENTIDADES_ACESSO.has(msg.entidade)) {
    const perfilEfetivo: Perfil = user.superAdmin ? "GESTOR" : (user.perfilAtivo ?? user.perfis[0]);
    try {
      await exigirAcessoEntidade(
        {
          usuarioId: user.id,
          empresaId: user.empresaId,
          perfil: perfilEfetivo,
          imobiliariaId: user.imobiliariaId,
          correspondenteId: user.correspondenteId,
          superAdmin: Boolean(user.superAdmin),
        },
        msg.entidade as "PreCadastro" | "Reserva" | "Repasse",
        msg.entidadeId,
      );
    } catch (e) {
      if (e instanceof ErroNegocio) {
        return NextResponse.json({ erro: e.message }, { status: 403 });
      }
      return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
    }
  } else if (!user.superAdmin && !user.perfis?.includes("GESTOR")) {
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
