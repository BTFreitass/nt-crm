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
    csvCelulaSegura(p.pessoa.nome),
    csvCelulaSegura(p.pessoa.cpf ?? ""),
    csvCelulaSegura(p.pessoa.telefone ?? ""),
    csvCelulaSegura(p.pessoa.email ?? ""),
    csvCelulaSegura(p.situacao.nome),
    csvCelulaSegura(p.corretor.nome),
    csvCelulaSegura(p.correspondente?.razaoSocial ?? ""),
    csvCelulaSegura(p.empreendimento.nome),
    csvCelulaSegura(p.banco ?? ""),
    csvCelulaSegura(Number(p.rendaComprovada).toFixed(2).replace(".", ",")),
    csvCelulaSegura(p.valorFinanciamento ? Number(p.valorFinanciamento).toFixed(2).replace(".", ",") : ""),
    csvCelulaSegura(p.valorAvaliacao ? Number(p.valorAvaliacao).toFixed(2).replace(".", ",") : ""),
    csvCelulaSegura(p.criadoEm.toLocaleString("pt-BR")),
  ]);

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pre-cadastros-nt-crm.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
