import { connection, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { diaSP } from "@/lib/datas";
import { prisma } from "@/lib/prisma";
import { protegerApiPorIp } from "@/lib/protecao-ip";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { montarPacoteBackupZip } from "@/modules/saas/backup.regras";

const LIMITE = 5000;

export async function GET(request: Request) {
  await connection();
  const bloqueio = await protegerApiPorIp(request, {
    escopo: "backup_completo",
    rota: "/api/exportar/backup",
    limite: 5,
    janelaMs: 10 * 60_000,
    strikesParaBloqueio: 3,
    bloqueioMs: 15 * 60_000,
  });
  if (bloqueio) return bloqueio;

  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.empresaId) {
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  }
  const permitido = Boolean(user.superAdmin) || Boolean(user.perfis?.includes("GESTOR"));
  if (!permitido) {
    return NextResponse.json({ erro: "Somente Gestor ou Super-Admin podem exportar o backup completo." }, { status: 403 });
  }

  const empresaId = user.empresaId;
  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: { id: true, nome: true, slug: true, tipo: true, plano: true, statusAssinatura: true },
  });
  if (!empresa) {
    return NextResponse.json({ erro: "Empresa não encontrada." }, { status: 404 });
  }

  const [leads, preCadastros, reservas, empreendimentos, imoveisAvulsos, comissoes, financeiro, consorcios, tarefas, equipe] =
    await Promise.all([
      prisma.lead.findMany({
        where: { empresaId },
        select: {
          id: true,
          origem: true,
          tags: true,
          criadoEm: true,
          pessoa: { select: { nome: true, cpf: true, telefone: true, email: true, rendaFamiliar: true } },
          situacao: { select: { nome: true } },
          corretor: { select: { nome: true } },
          empreendimento: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.preCadastro.findMany({
        where: { empresaId },
        select: {
          id: true,
          rendaComprovada: true,
          valorFinanciamento: true,
          banco: true,
          criadoEm: true,
          pessoa: { select: { nome: true, cpf: true } },
          empreendimento: { select: { nome: true } },
          corretor: { select: { nome: true } },
          correspondente: { select: { razaoSocial: true } },
          situacao: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.reserva.findMany({
        where: { empresaId },
        select: {
          id: true,
          valorTabela: true,
          valorTotal: true,
          ativa: true,
          criadoEm: true,
          pessoa: { select: { nome: true } },
          unidade: {
            select: {
              numero: true,
              bloco: { select: { etapa: { select: { empreendimento: { select: { nome: true } } } } } },
            },
          },
          corretor: { select: { nome: true } },
          situacao: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.empreendimento.findMany({
        where: { empresaId },
        select: { id: true, nome: true, cidade: true, uf: true, statusObra: true, percentualObra: true, ativo: true },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.imovelAvulso.findMany({
        where: { empresaId },
        select: {
          id: true,
          codigo: true,
          titulo: true,
          finalidade: true,
          status: true,
          cidade: true,
          bairro: true,
          valorVenda: true,
          valorLocacao: true,
        },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.comissao.findMany({
        where: { empresaId },
        select: {
          id: true,
          beneficiario: true,
          valor: true,
          criadoEm: true,
          corretor: { select: { nome: true } },
          imobiliaria: { select: { nomeFantasia: true } },
          situacao: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.lancamentoFinanceiro.findMany({
        where: { empresaId },
        select: {
          id: true,
          tipo: true,
          categoria: true,
          descricao: true,
          valor: true,
          status: true,
          vencimento: true,
          pagoEm: true,
        },
        orderBy: { vencimento: "desc" },
        take: LIMITE,
      }),
      prisma.consorcioCota.findMany({
        where: { empresaId },
        select: {
          id: true,
          clienteNome: true,
          administradora: true,
          grupo: true,
          cota: true,
          valorCarta: true,
          valorParcela: true,
          status: true,
          criadoEm: true,
          corretor: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: LIMITE,
      }),
      prisma.tarefa.findMany({
        where: { empresaId },
        select: {
          id: true,
          titulo: true,
          dataHora: true,
          concluida: true,
          responsavel: { select: { nome: true } },
        },
        orderBy: { dataHora: "desc" },
        take: LIMITE,
      }),
      prisma.usuario.findMany({
        where: { empresaId },
        select: {
          id: true,
          nome: true,
          email: true,
          telefone: true,
          creci: true,
          ativo: true,
          criadoEm: true,
          perfis: { select: { perfil: true } },
        },
        orderBy: { nome: "asc" },
        take: LIMITE,
      }),
    ]);

  const zip = montarPacoteBackupZip({
    exportadoEm: new Date().toISOString(),
    empresa,
    leads: leads.map((l) => ({
      id: l.id,
      nome: l.pessoa.nome,
      cpf: l.pessoa.cpf,
      telefone: l.pessoa.telefone,
      email: l.pessoa.email,
      rendaFamiliar: l.pessoa.rendaFamiliar ? Number(l.pessoa.rendaFamiliar) : null,
      origem: l.origem,
      situacao: l.situacao.nome,
      corretor: l.corretor?.nome ?? null,
      empreendimento: l.empreendimento?.nome ?? null,
      tags: l.tags ?? [],
      criadoEm: l.criadoEm.toISOString(),
    })),
    preCadastros: preCadastros.map((p) => ({
      id: p.id,
      cliente: p.pessoa.nome,
      cpf: p.pessoa.cpf,
      empreendimento: p.empreendimento.nome,
      corretor: p.corretor.nome,
      correspondente: p.correspondente?.razaoSocial ?? null,
      situacao: p.situacao.nome,
      rendaComprovada: Number(p.rendaComprovada),
      valorFinanciamento: p.valorFinanciamento ? Number(p.valorFinanciamento) : null,
      banco: p.banco,
      criadoEm: p.criadoEm.toISOString(),
    })),
    reservas: reservas.map((r) => ({
      id: r.id,
      cliente: r.pessoa.nome,
      empreendimento: r.unidade.bloco.etapa.empreendimento.nome,
      unidade: r.unidade.numero,
      corretor: r.corretor.nome,
      situacao: r.situacao.nome,
      valorTabela: Number(r.valorTabela),
      valorTotal: Number(r.valorTotal),
      ativa: r.ativa,
      criadoEm: r.criadoEm.toISOString(),
    })),
    empreendimentos,
    imoveisAvulsos: imoveisAvulsos.map((i) => ({
      id: i.id,
      codigo: i.codigo,
      titulo: i.titulo,
      finalidade: i.finalidade,
      status: i.status,
      cidade: i.cidade,
      bairro: i.bairro,
      valorVenda: i.valorVenda ? Number(i.valorVenda) : null,
      valorLocacao: i.valorLocacao ? Number(i.valorLocacao) : null,
    })),
    comissoes: comissoes.map((c) => ({
      id: c.id,
      beneficiario: c.corretor?.nome ?? c.imobiliaria?.nomeFantasia ?? "—",
      tipo: c.beneficiario,
      valor: Number(c.valor),
      situacao: c.situacao.nome,
      criadoEm: c.criadoEm.toISOString(),
    })),
    financeiro: financeiro.map((f) => ({
      id: f.id,
      tipo: f.tipo,
      categoria: f.categoria,
      descricao: f.descricao,
      valor: Number(f.valor),
      status: f.status,
      vencimento: f.vencimento.toISOString(),
      pagoEm: f.pagoEm?.toISOString() ?? null,
    })),
    consorcios: consorcios.map((c) => ({
      id: c.id,
      clienteNome: c.clienteNome,
      administradora: c.administradora,
      grupo: c.grupo,
      cota: c.cota,
      valorCarta: Number(c.valorCarta),
      valorParcela: Number(c.valorParcela),
      status: c.status,
      corretor: c.corretor.nome,
      criadoEm: c.criadoEm.toISOString(),
    })),
    tarefas: tarefas.map((t) => ({
      id: t.id,
      titulo: t.titulo,
      dataHora: t.dataHora.toISOString(),
      concluida: t.concluida,
      responsavel: t.responsavel.nome,
    })),
    equipe: equipe.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      telefone: u.telefone,
      creci: u.creci,
      perfis: u.perfis.map((p) => p.perfil),
      ativo: u.ativo,
      criadoEm: u.criadoEm.toISOString(),
    })),
  });

  void registrarLogSistema({
    empresaId,
    usuarioId: user.id,
    usuarioNome: `${user.name} (${user.email})`,
    perfil: user.perfilAtivo ?? "GESTOR",
    nivel: "INFO",
    categoria: "SEGURANCA",
    modulo: "Backup",
    acao: "exportar_backup_completo",
    mensagem: `Backup completo exportado (.ZIP) para ${empresa.nome} (${leads.length} leads, ${preCadastros.length} pastas, ${reservas.length} reservas).`,
    rota: "/api/exportar/backup",
  });

  const slugLimpo = empresa.slug.replace(/[^a-z0-9-_]/gi, "-") || "empresa";
  return new NextResponse(new Uint8Array(zip), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="backup-nt-crm-${slugLimpo}-${diaSP()}.zip"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
