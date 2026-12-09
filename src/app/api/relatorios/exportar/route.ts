import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { exportarCsv, type TipoRelatorioCsv } from "@/modules/relatorios/relatorios.service";

const TIPOS_VALIDOS = new Set<TipoRelatorioCsv>(["leads", "vendas", "comissoes", "boletos", "chamados"]);

export async function GET(request: Request) {
  const session = await auth();
  const u = session?.user;
  if (!u?.id || (!u.superAdmin && !u.perfis.includes("GESTOR"))) {
    return NextResponse.json({ ok: false, erro: "Acesso restrito ao gestor." }, { status: 403 });
  }

  const tipo = new URL(request.url).searchParams.get("tipo") as TipoRelatorioCsv;
  if (!TIPOS_VALIDOS.has(tipo)) {
    return NextResponse.json({ ok: false, erro: "Tipo de relatório inválido." }, { status: 400 });
  }

  const { arquivo, csv } = await exportarCsv(
    {
      usuarioId: u.id,
      empresaId: u.empresaId,
      perfil: "GESTOR",
      imobiliariaId: u.imobiliariaId,
      correspondenteId: u.correspondenteId,
    },
    tipo,
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${arquivo}"`,
    },
  });
}
