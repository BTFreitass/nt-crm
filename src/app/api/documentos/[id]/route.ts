import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import type { Perfil } from "@/generated/prisma/enums";
import { abrirArquivo, TIPOS_EXIBICAO_SEGURA } from "@/lib/storage";
import { ErroNegocio } from "@/lib/erro-negocio";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { documentoParaDownload } from "@/modules/documentos/documentos.service";

/** Download de documento: confere sessão e escopo; redireciona para URL assinada (Supabase) ou serve o arquivo local. */
export async function GET(req: NextRequest, { params }: RouteContext<"/api/documentos/[id]">) {
  const { id } = await params;
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return NextResponse.json({ erro: "Faça login." }, { status: 401 });
  const ehSuperAdmin = Boolean(u.superAdmin);
  const perfilSolicitado = (req.nextUrl.searchParams.get("perfil") as Perfil | null) ?? u.perfilAtivo ?? u.perfis[0];
  if (!perfilSolicitado || (!u.perfis.includes(perfilSolicitado) && !ehSuperAdmin)) {
    return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
  }
  const perfilEfetivo: Perfil = ehSuperAdmin ? "GESTOR" : perfilSolicitado;
  const forcarDownload = req.nextUrl.searchParams.get("baixar") === "1";
  try {
    const d = await documentoParaDownload(
      {
        usuarioId: u.id,
        empresaId: u.empresaId,
        perfil: perfilEfetivo,
        imobiliariaId: u.imobiliariaId,
        correspondenteId: u.correspondenteId,
      },
      id,
    );
    if (!d) return NextResponse.json({ erro: "Documento não encontrado." }, { status: 404 });
    void registrarLogSistema({
      empresaId: u.empresaId,
      usuarioId: u.id,
      usuarioNome: `${u.name} (${u.email})`,
      perfil: perfilEfetivo,
      nivel: "INFO",
      categoria: "SEGURANCA",
      modulo: "Documentos",
      acao: forcarDownload ? "download_documento" : "visualizar_documento",
      entidade: d.entidade,
      entidadeId: d.entidadeId,
      mensagem: `${forcarDownload ? "Download" : "Abertura"} de documento "${d.tipo}" (${d.nomeArquivo}).`,
      rota: `/api/documentos/${id}`,
    });
    const arq = await abrirArquivo(d.url);
    if ("redirecionar" in arq) return NextResponse.redirect(arq.redirecionar);
    const mime = (d.mimeType ?? "").toLowerCase();
    const seguro = TIPOS_EXIBICAO_SEGURA.has(mime);
    const disposicao = forcarDownload || !seguro ? "attachment" : "inline";
    return new NextResponse(new Uint8Array(arq.conteudo), {
      headers: {
        "Content-Type": seguro ? mime : "application/octet-stream",
        "Content-Disposition": `${disposicao}; filename*=UTF-8''${encodeURIComponent(d.nomeArquivo)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        // (sem CSP sandbox no PDF: o visualizador do Chrome não abre PDF em documento sandboxed)
        ...(seguro ? {} : { "Content-Security-Policy": "sandbox; default-src 'none'" }),
      },
    });
  } catch (e) {
    if (e instanceof ErroNegocio) {
      return NextResponse.json({ erro: e.message }, { status: 403 });
    }
    console.error("[GET /api/documentos/[id]]", e);
    const msg = e instanceof Error ? e.message : "Erro ao abrir o arquivo.";
    return NextResponse.json({ erro: msg }, { status: 500 });
  }
}
