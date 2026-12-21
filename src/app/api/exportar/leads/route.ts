import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.empresaId) {
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  }
  const permitido =
    Boolean(user.superAdmin) ||
    user.perfis?.includes("GESTOR") ||
    user.perfis?.includes("COORDENADOR");
  if (!permitido) {
    return NextResponse.json({ erro: "Somente Gestor, Coordenador ou Super-Admin podem exportar." }, { status: 403 });
  }

  const leads = await prisma.lead.findMany({
    where: { empresaId: user.empresaId },
    include: {
      pessoa: { select: { nome: true, cpf: true, telefone: true, email: true, rendaFamiliar: true, estadoCivil: true } },
      situacao: { select: { nome: true } },
      corretor: { select: { nome: true } },
      empreendimento: { select: { nome: true } },
    },
    orderBy: { criadoEm: "desc" },
    take: 5000,
  });

  const cabecalho = [
    "Nome",
    "CPF",
    "Telefone",
    "E-mail",
    "Estado Civil",
    "Renda (R$)",
    "Origem",
    "Etapa",
    "Corretor",
    "Empreendimento",
    "Criado em",
  ];
  const linhas = leads.map((l) => [
    csvCell(l.pessoa.nome),
    csvCell(l.pessoa.cpf ?? ""),
    csvCell(l.pessoa.telefone ?? ""),
    csvCell(l.pessoa.email ?? ""),
    csvCell(l.pessoa.estadoCivil ?? ""),
    csvCell(l.pessoa.rendaFamiliar ? Number(l.pessoa.rendaFamiliar).toFixed(2).replace(".", ",") : ""),
    csvCell(l.origem ?? ""),
    csvCell(l.situacao.nome),
    csvCell(l.corretor?.nome ?? ""),
    csvCell(l.empreendimento?.nome ?? ""),
    csvCell(l.criadoEm.toLocaleString("pt-BR")),
  ]);

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-nt-crm.csv"`,
    },
  });
}
