import { NextResponse } from "next/server";
import { exigirSessaoApi } from "@/lib/api-auth";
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

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${arquivo}"`,
    },
  });
}
