import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import { consultarAuditoriaSuperAdmin, type FiltrosAuditoria } from "@/modules/auditoria/auditoria.service";
import { escaparCsv } from "@/modules/auditoria/sanitizar";
import { formatarDataHora } from "@/lib/format";

/** Exportação CSV da Central de Logs & Auditoria — acesso 100% exclusivo ao Super-Admin. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !(await verificarSuperAdmin(session.user.id))) {
    return NextResponse.json({ erro: "Acesso restrito ao Super-Admin." }, { status: 403 });
  }

  const sp = new URL(req.url).searchParams;
  const filtros: FiltrosAuditoria = {
    aba: (sp.get("aba") as FiltrosAuditoria["aba"]) || "todos",
    empresaId: sp.get("empresaId") || undefined,
    usuarioId: sp.get("usuarioId") || undefined,
    nivel: sp.get("nivel") || undefined,
    modulo: sp.get("modulo") || undefined,
    q: sp.get("q") || undefined,
    de: sp.get("de") || undefined,
    ate: sp.get("ate") || undefined,
    limite: 500,
  };

  const { eventos } = await consultarAuditoriaSuperAdmin(session.user.id, filtros);

  const cabecalho = [
    "Data/Hora",
    "Empresa",
    "Usuário",
    "Perfil",
    "Nível",
    "Categoria",
    "Módulo",
    "Ação/Campo",
    "Antes",
    "Depois",
    "Mensagem",
    "Rota",
    "IP",
    "Detalhes",
  ];

  const linhas = [
    cabecalho.join(";"),
    ...eventos.map((ev) =>
      [
        formatarDataHora(ev.criadoEm),
        ev.empresaNome,
        ev.usuarioNome,
        ev.perfil ?? "",
        ev.nivel,
        ev.categoria,
        ev.modulo,
        ev.acao,
        ev.antes ?? "",
        ev.depois ?? "",
        ev.mensagem,
        ev.rota ?? "",
        ev.ip ?? "",
        ev.detalhes ?? "",
      ]
        .map(escaparCsv)
        .join(";"),
    ),
  ];

  const csv = "\uFEFF" + linhas.join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="auditoria-ntcrm-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
