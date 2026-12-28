import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvCelulaSegura } from "@/lib/seguranca";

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
    csvCelulaSegura(l.pessoa.nome),
    csvCelulaSegura(l.pessoa.cpf ?? ""),
    csvCelulaSegura(l.pessoa.telefone ?? ""),
    csvCelulaSegura(l.pessoa.email ?? ""),
    csvCelulaSegura(l.pessoa.estadoCivil ?? ""),
    csvCelulaSegura(l.pessoa.rendaFamiliar ? Number(l.pessoa.rendaFamiliar).toFixed(2).replace(".", ",") : ""),
    csvCelulaSegura(l.origem ?? ""),
    csvCelulaSegura(l.situacao.nome),
    csvCelulaSegura(l.corretor?.nome ?? ""),
    csvCelulaSegura(l.empreendimento?.nome ?? ""),
    csvCelulaSegura(l.criadoEm.toLocaleString("pt-BR")),
  ]);

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-nt-crm.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
