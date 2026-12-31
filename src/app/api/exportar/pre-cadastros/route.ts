import { NextResponse } from "next/server";
import { exigirSessaoApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { escopoPreCadastro } from "@/lib/scope";
import { csvCelulaSegura } from "@/lib/seguranca";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { ErroNegocio } from "@/lib/result";

export async function GET() {
  const sessao = await exigirSessaoApi(
    ["GESTOR", "COORDENADOR"],
    "Somente Gestor, Coordenador ou Super-Admin podem exportar.",
  );
  if (!sessao.ok) return sessao.response;
  try {
    await exigirPermissaoGrupo(sessao.ctx, "relatorios.exportar");
  } catch (e) {
    return NextResponse.json({ erro: e instanceof ErroNegocio ? e.message : "Sem permissão." }, { status: 403 });
  }

  const pastas = await prisma.preCadastro.findMany({
    where: escopoPreCadastro(sessao.ctx),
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
    csvCelulaSegura(p.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })),
  ]);

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
  void registrarLogSistema({
    empresaId: sessao.ctx.empresaId,
    usuarioId: sessao.ctx.usuarioId,
    perfil: sessao.ctx.perfil,
    nivel: "INFO",
    categoria: "SEGURANCA",
    modulo: "Exportacao",
    acao: "exportar_precadastros_csv",
    mensagem: `Exportação CSV de ${pastas.length} pasta(s) de pré-cadastro.`,
    rota: "/api/exportar/pre-cadastros",
  });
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
