import { NextResponse } from "next/server";
import { exigirSessaoApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { escopoLead } from "@/lib/scope";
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

  const leads = await prisma.lead.findMany({
    where: escopoLead(sessao.ctx),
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
    csvCelulaSegura(l.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })),
  ]);

  const csv = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
  void registrarLogSistema({
    empresaId: sessao.ctx.empresaId,
    usuarioId: sessao.ctx.usuarioId,
    perfil: sessao.ctx.perfil,
    nivel: "INFO",
    categoria: "SEGURANCA",
    modulo: "Exportacao",
    acao: "exportar_leads_csv",
    mensagem: `Exportação CSV de ${leads.length} lead(s).`,
    rota: "/api/exportar/leads",
  });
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
