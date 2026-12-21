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

  const pastas = await prisma.preCadastro.findMany({
    where: { empresaId: user.empresaId },
    include: {
      pessoa: { select: { nome: true, cpf: true, telefone: true, email: true } },
      situacao: { select: { nome: true } },
      corretor: { select: { nome: true } },
      correspondente: { select: { razaoSocial: true } },
      empreendimento: { select: { nome: true } },
    },
    orderBy: { criadoEm: "desc" },
    take: 5000,
  });

  const cabecalho = [
    "Cliente",
    "CPF",
    "Telefone",
    "E-mail",
    "Etapa",
    "Corretor",
    "Correspondente",
    "Empreendimento",
    "Banco",
    "Renda Comprovada (R$)",
    "Financiamento (R$)",
    "Avaliação (R$)",
    "Criado em",
  ];
  const linhas = pastas.map((p) => [
    csvCell(p.pessoa.nome),
    csvCell(p.pessoa.cpf ?? ""),
    csvCell(p.pessoa.telefone ?? ""),
    csvCell(p.pessoa.email ?? ""),
    csvCell(p.situacao.nome),
    csvCell(p.corretor.nome),
    csvCell(p.correspondente?.razaoSocial ?? ""),
    csvCell(p.empreendimento.nome),
    csvCell(p.banco ?? ""),
    csvCell(Number(p.rendaComprovada).toFixed(2).replace(".", ",")),
    csvCell(p.valorFinanciamento ? Number(p.valorFinanciamento).toFixed(2).replace(".", ",") : ""),
    csvCell(p.valorAvaliacao ? Number(p.valorAvaliacao).toFixed(2).replace(".", ",") : ""),
    csvCell(p.criadoEm.toLocaleString("pt-BR")),
  ]);

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pre-cadastros-nt-crm.csv"`,
    },
  });
}
