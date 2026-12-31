import { NextResponse } from "next/server";
import { exigirSessaoApi } from "@/lib/api-auth";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { exportarCsv, type TipoRelatorioCsv } from "@/modules/relatorios/relatorios.service";

const TIPOS_VALIDOS = new Set<TipoRelatorioCsv>(["leads", "vendas", "comissoes", "boletos", "chamados"]);

export async function GET(request: Request) {
  const sessao = await exigirSessaoApi(["GESTOR"], "Acesso restrito ao gestor.");
  if (!sessao.ok) return sessao.response;

  const tipo = new URL(request.url).searchParams.get("tipo") as TipoRelatorioCsv;
  if (!TIPOS_VALIDOS.has(tipo)) {
    return NextResponse.json({ ok: false, erro: "Tipo de relatório inválido." }, { status: 400 });
  }

  const { arquivo, csv } = await exportarCsv(sessao.ctx, tipo);
  void registrarLogSistema({
    empresaId: sessao.ctx.empresaId,
    usuarioId: sessao.ctx.usuarioId,
    perfil: sessao.ctx.perfil,
    nivel: "INFO",
    categoria: "SEGURANCA",
    modulo: "Exportacao",
    acao: `exportar_relatorio_${tipo}`,
    mensagem: `Exportação CSV do relatório "${tipo}" (${arquivo}).`,
    rota: "/api/relatorios/exportar",
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${arquivo}"`,
    },
  });
}
