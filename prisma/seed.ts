/**
 * Seed do NT CRM: dados de DEMONSTRAÇÃO para desenvolvimento e testes.
 *
 * - Banco vazio: cria a empresa de demonstração. Senha dos usuários: SEED_SENHA (padrão "ntcrm123",
 *   apenas para uso local; quem entra com ela é obrigado a trocar a senha).
 * - Banco com dados: só completa padrões que faltarem (workflow, regra de comissão, modelo de
 *   contrato). NUNCA apaga dados de um banco existente.
 * - NÃO roda mais no deploy da Vercel (removido do vercel-build em 04/12/2026).
 * - Para apagar tudo e recriar (somente em desenvolvimento): npm run db:seed:recriar
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type SituacaoUnidade, type TipoInteracao } from "../src/generated/prisma/client";
import { calcularScore } from "../src/modules/leads/score";
import { urlBanco } from "../src/lib/db-url";
import { MODELO_CONTRATO_PADRAO, PADROES } from "../src/modules/workflow/padroes";
import { gerarParcelas, type Serie } from "../src/modules/reservas/condicao";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlBanco("migracao") }) });

const SENHA = process.env.SEED_SENHA || "ntcrm123";
const agora = new Date();
const dias = (n: number, hora = 10, minuto = 0) => {
  const d = new Date(agora);
  d.setDate(d.getDate() + n);
  d.setHours(hora, minuto, 0, 0);
  return d;
};


const LEADS: {
  nome: string;
  tel: string;
  email?: string;
  cpf?: string;
  renda?: number;
  situacao: string;
  origem: string;
  midia?: string;
  pdv?: string;
  corretor: 0 | 1;
  criadoHa: number;
  tags?: string[];
  profissao?: string;
  estadoCivil?: string;
  motivoPerda?: string;
}[] = [
  { nome: "Ana Paula Ribeiro", tel: "79991230001", email: "ana.ribeiro@email.com", situacao: "Novo", origem: "Site", midia: "Google", corretor: 0, criadoHa: 0, tags: ["MCMV"] },
  { nome: "Bruno Henrique Santos", tel: "79991230002", situacao: "Novo", origem: "Facebook Ads", midia: "Meta", corretor: 1, criadoHa: 0 },
  { nome: "Carla Menezes", tel: "79991230003", email: "carla.m@email.com", situacao: "Atendimento IA", origem: "Instagram", midia: "Meta", corretor: 0, criadoHa: 1 },
  { nome: "Diego Albuquerque", tel: "79991230004", situacao: "Aguardando corretor", origem: "Portal ZAP", midia: "Portal", corretor: 1, criadoHa: 1 },
  { nome: "Elaine Cristina Souza", tel: "79991230005", email: "elaine.souza@email.com", situacao: "Tentativa de contato 1", origem: "Site", midia: "Google", corretor: 0, criadoHa: 2 },
  { nome: "Fábio Nascimento", tel: "79991230006", situacao: "Tentativa de contato 2", origem: "WhatsApp", midia: "Orgânico", corretor: 1, criadoHa: 4 },
  { nome: "Gabriela Fontes", tel: "79991230007", email: "gabi.fontes@email.com", renda: 4200, situacao: "Em atendimento", origem: "Indicação", corretor: 0, criadoHa: 5, profissao: "Enfermeira", tags: ["MCMV", "1º imóvel"] },
  { nome: "Henrique Lima Barreto", tel: "79991230008", email: "henrique.lb@email.com", situacao: "Em atendimento", origem: "Facebook Ads", midia: "Meta", corretor: 1, criadoHa: 6 },
  { nome: "Isabela Prado", tel: "79991230009", email: "isa.prado@email.com", renda: 6500, situacao: "Visita agendada", origem: "Plantão", pdv: "Estande Vila Nova", corretor: 0, criadoHa: 7, estadoCivil: "Casada" },
  { nome: "João Victor Melo", tel: "79991230010", situacao: "Visita agendada", origem: "Instagram", midia: "Meta", corretor: 1, criadoHa: 8 },
  { nome: "Karina Oliveira Dantas", tel: "79991230011", email: "karina.od@email.com", cpf: "52998224725", renda: 5100, situacao: "Visita realizada", origem: "Site", midia: "Google", corretor: 0, criadoHa: 10, profissao: "Professora" },
  { nome: "Leonardo Campos", tel: "79991230012", email: "leo.campos@email.com", renda: 7800, situacao: "Visita realizada", origem: "Plantão", pdv: "Estande Vila Nova", corretor: 1, criadoHa: 11 },
  { nome: "Mariana Teles", tel: "79991230013", email: "mari.teles@email.com", situacao: "Visita cancelada", origem: "Portal ZAP", midia: "Portal", corretor: 0, criadoHa: 12 },
  { nome: "Nelson Araújo Filho", tel: "79991230014", email: "nelson.af@email.com", cpf: "11144477735", renda: 3900, situacao: "Pré-cadastro", origem: "Indicação", corretor: 1, criadoHa: 15, estadoCivil: "Solteiro", tags: ["FGTS"] },
  { nome: "Olívia Rezende", tel: "79991230015", email: "olivia.r@email.com", cpf: "39053344705", renda: 8800, situacao: "Pré-cadastro", origem: "Site", midia: "Google", corretor: 0, criadoHa: 16, profissao: "Advogada" },
  { nome: "Paulo Sérgio Matos", tel: "79991230016", email: "paulo.matos@email.com", cpf: "15350946056", renda: 6100, situacao: "Com reserva", origem: "Plantão", pdv: "Estande Vila Nova", corretor: 1, criadoHa: 20 },
  { nome: "Quitéria Alves", tel: "79991230017", email: "quiteria.a@email.com", cpf: "71428793860", renda: 4500, situacao: "Com reserva", origem: "Facebook Ads", midia: "Meta", corretor: 0, criadoHa: 22 },
  { nome: "Rafael Costa Pinto", tel: "79991230018", email: "rafael.cp@email.com", cpf: "86288366757", renda: 9200, situacao: "Venda realizada", origem: "Indicação", corretor: 1, criadoHa: 35 },
  { nome: "Sabrina Lopes", tel: "79991230019", email: "sabrina.l@email.com", situacao: "Perdido", origem: "Instagram", midia: "Meta", corretor: 0, criadoHa: 25, motivoPerda: "Comprou com outra construtora" },
  { nome: "Thiago Freire", tel: "79991230020", situacao: "Perdido", origem: "Portal ZAP", midia: "Portal", corretor: 1, criadoHa: 30, motivoPerda: "Sem renda para financiar" },
];

async function limpar() {
  // Uma única instrução TRUNCATE CASCADE evita dezenas de round-trips de rede (e timeout de 5s) entre Vercel e Supabase.
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Empresa", "Historico", "Notificacao", "Documento", "Mensagem", "TokenSenha" CASCADE',
  );
}

/** Cria as situações padrão que faltarem (por processo) e o modelo de contrato padrão. Idempotente. */
async function garantirPadroes(empresaId: string) {
  const mapas: Record<string, Map<string, string>> = {};
  for (const [processo, lista] of Object.entries(PADROES) as [keyof typeof PADROES, (typeof PADROES)[keyof typeof PADROES]][]) {
    const existentes = await prisma.workflowSituacao.findMany({ where: { empresaId, processo } });
    if (existentes.length === 0) {
      for (const [i, s] of lista.entries()) {
        await prisma.workflowSituacao.create({
          data: {
            empresaId,
            processo,
            nome: s.nome,
            cor: s.cor,
            ordem: i,
            prazoHoras: s.prazoHoras,
            finaliza: s.finaliza ?? false,
            cancela: s.cancela ?? false,
            camposObrigatorios: s.campos ?? [],
            documentosObrigatorios: s.documentos ?? [],
            perfisPermitidos: s.perfis ?? [],
          },
        });
      }
    }
    const todas = await prisma.workflowSituacao.findMany({ where: { empresaId, processo } });
    mapas[processo] = new Map(todas.map((s) => [s.nome, s.id]));
  }
  if ((await prisma.comissaoRegra.count({ where: { empresaId } })) === 0) {
    await prisma.comissaoRegra.create({ data: { empresaId, nome: "Regra geral", percentualImobiliaria: 4, percentualCorretor: 1.5 } });
  }
  if ((await prisma.modeloContrato.count({ where: { empresaId } })) === 0) {
    await prisma.modeloContrato.create({ data: { empresaId, nome: "Proposta e reserva de compra (padrão)", conteudo: MODELO_CONTRATO_PADRAO } });
  }
  return mapas;
}

/**
 * Recriação única dos dados de demonstração, autorizada pelo dono em 30/11/2026 (Fases 1-5 + SaaS).
 * Roda uma vez por banco (marcada em Historico) e SÓ se todos os usuários forem os de
 * demonstração; havendo qualquer usuário real, não apaga nada.
 */
const RECRIACAO_DEMO = "recriacao-demo-2026-11-30-superadmin-separado";
const EQUIPE_INICIAL = "equipe-inicial-2026-12-03";
const EQUIPE_VIRTUS = "equipe-virtus-2026-12-03";
const CORRESPONDENTES_VIRTUS = "correspondentes-virtus-2026-12-03";
const EMPRESA_VIRTUS_ONLY = "empresa-virtus-2026-12-04";
const DOMINIOS_DEMO = ["@ntcrm.com.br", "@exemplo.com.br"];

const EQUIPE_REAL: Array<{ nome: string; slug: string; perfil: "CORRETOR" | "GESTOR"; superAdmin?: boolean }> = [
  { nome: "Bruno", slug: "bruno", perfil: "GESTOR", superAdmin: true },
  { nome: "Mathias", slug: "mathias", perfil: "CORRETOR" },
  { nome: "Alessandra", slug: "alessandra", perfil: "CORRETOR" },
  { nome: "Gustavo", slug: "gustavo", perfil: "CORRETOR" },
  { nome: "Dayane", slug: "dayane", perfil: "CORRETOR" },
  { nome: "Juares", slug: "juares", perfil: "CORRETOR" },
  { nome: "João", slug: "joao", perfil: "CORRETOR" },
  { nome: "Rafaela", slug: "rafaela", perfil: "CORRETOR" },
  { nome: "Altenir", slug: "altenir", perfil: "CORRETOR" },
  { nome: "Nayra", slug: "nayra", perfil: "CORRETOR" },
  { nome: "Adail", slug: "adail", perfil: "CORRETOR" },
  { nome: "Jorge", slug: "jorge", perfil: "CORRETOR" },
  { nome: "Samuel", slug: "samuel", perfil: "CORRETOR" },
  { nome: "Yasmin", slug: "yasmin", perfil: "CORRETOR" },
  { nome: "Andrea", slug: "andrea", perfil: "GESTOR" },
  { nome: "Wesley", slug: "wesley", perfil: "GESTOR" },
];

async function criarEquipeInicialUnicaVez(empresaId: string) {
  const jaFezVirtus = await prisma.historico.findFirst({
    where: { entidade: "Sistema", entidadeId: EQUIPE_VIRTUS },
  });
  if (jaFezVirtus) return;

  const hash = await bcrypt.hash(SENHA, 10);
  let criados = 0;
  let atualizados = 0;

  for (const m of EQUIPE_REAL) {
    const emailNovo = `${m.slug}@virtus.com.br`;
    const emailAntigo = `${m.slug}@ntimoveis.com.br`;

    const jaNovo = await prisma.usuario.findUnique({ where: { email: emailNovo } });
    if (jaNovo) {
      if (m.superAdmin && !jaNovo.superAdmin) {
        await prisma.usuario.update({ where: { id: jaNovo.id }, data: { superAdmin: true } });
        atualizados += 1;
      }
      continue;
    }

    const jaAntigo = await prisma.usuario.findUnique({ where: { email: emailAntigo } });
    if (jaAntigo) {
      await prisma.usuario.update({
        where: { id: jaAntigo.id },
        data: {
          email: emailNovo,
          ...(m.superAdmin ? { superAdmin: true } : {}),
        },
      });
      atualizados += 1;
      continue;
    }

    await prisma.usuario.create({
      data: {
        empresaId,
        nome: m.nome,
        email: emailNovo,
        senhaHash: hash,
        deveTrocarSenha: true,
        superAdmin: Boolean(m.superAdmin),
        perfis: { create: { perfil: m.perfil } },
      },
    });
    criados += 1;
  }

  await prisma.historico.createMany({
    data: [
      { empresaId, entidade: "Sistema", entidadeId: EQUIPE_INICIAL, campo: "equipe", depois: "migrado-para-virtus" },
      { empresaId, entidade: "Sistema", entidadeId: EQUIPE_VIRTUS, campo: "equipe", depois: `${criados} criados, ${atualizados} atualizados` },
    ],
  });
  console.log("Equipe Virtus configurada (%d criados, %d atualizados).", criados, atualizados);
}

async function criarCorrespondentesVirtusUnicaVez(empresaId: string) {
  const jaFez = await prisma.historico.findFirst({
    where: { entidade: "Sistema", entidadeId: CORRESPONDENTES_VIRTUS },
  });
  if (jaFez) return;

  let corr = await prisma.correspondente.findFirst({
    where: { empresaId, ativo: true },
    orderBy: { criadoEm: "asc" },
    select: { id: true },
  });
  if (!corr) {
    corr = await prisma.correspondente.create({
      data: {
        empresaId,
        razaoSocial: "Virtus Crédito Imobiliário (CCA)",
        cnpj: "00000000000199",
        bancos: ["Caixa", "Banco do Brasil", "Bradesco", "Itaú", "Santander"],
        ativo: true,
      },
      select: { id: true },
    });
  }

  const hash = await bcrypt.hash(SENHA, 10);
  const lista = [
    { nome: "Luiz", email: "luiz@virtus.com.br" },
    { nome: "Diego", email: "diego@virtus.com.br" },
  ];
  let criados = 0;

  for (const c of lista) {
    const existe = await prisma.usuario.findUnique({ where: { email: c.email } });
    if (existe) continue;
    await prisma.usuario.create({
      data: {
        empresaId,
        correspondenteId: corr.id,
        nome: c.nome,
        email: c.email,
        senhaHash: hash,
        deveTrocarSenha: true,
        perfis: { create: { perfil: "CORRESPONDENTE" } },
      },
    });
    criados += 1;
  }

  await prisma.historico.create({
    data: {
      empresaId,
      entidade: "Sistema",
      entidadeId: CORRESPONDENTES_VIRTUS,
      campo: "equipe",
      depois: `${criados} correspondentes criados`,
    },
  });
  console.log("Correspondentes Virtus criados (%d novos logins).", criados);
}

async function configurarEmpresaVirtusUnicaVez() {
  const jaFez = await prisma.historico.findFirst({
    where: { entidade: "Sistema", entidadeId: EMPRESA_VIRTUS_ONLY },
  });
  if (jaFez) return;

  // Renomeia a empresa principal (slug "nt") para Virtus Imobiliária (slug "virtus")
  const principal =
    (await prisma.empresa.findUnique({ where: { slug: "nt" } })) ??
    (await prisma.empresa.findFirst({ orderBy: { criadoEm: "asc" } }));

  if (principal) {
    const slugVirtusLivre = !(await prisma.empresa.findFirst({
      where: { slug: "virtus", id: { not: principal.id } },
    }));
    await prisma.empresa.update({
      where: { id: principal.id },
      data: {
        nome: "Virtus Imobiliária",
        ...(slugVirtusLivre ? { slug: "virtus" } : {}),
      },
    });
  }

  // Remove a empresa fictícia de exemplo (slug "exemplo") se existir e não tiver usuários
  const exemplo = await prisma.empresa.findUnique({
    where: { slug: "exemplo" },
    include: { _count: { select: { usuarios: true } } },
  });
  if (exemplo && exemplo._count.usuarios === 0 && exemplo.id !== principal?.id) {
    // Tudo numa transação: se sobrar alguma referência, nada é apagado e o seed segue em frente
    // (antes, a regra de comissão padrão da empresa "exemplo" barrava o delete e derrubava o deploy).
    const where = { empresaId: exemplo.id };
    try {
      await prisma.$transaction([
        prisma.comissaoRegra.deleteMany({ where }),
        prisma.workflowSituacao.deleteMany({ where }),
        prisma.modeloContrato.deleteMany({ where }),
        prisma.templateMensagem.deleteMany({ where }),
        prisma.integracaoConfig.deleteMany({ where }),
        prisma.faturaSaaS.deleteMany({ where }),
        prisma.notificacao.deleteMany({ where }),
        prisma.historico.deleteMany({ where }),
        prisma.empresa.delete({ where: { id: exemplo.id } }),
      ]);
      console.log("Empresa fictícia 'exemplo' removida.");
    } catch (e) {
      console.warn("Empresa 'exemplo' não removida (ainda tem dados ligados a ela):", e instanceof Error ? e.message : e);
    }
  }

  if (principal) {
    await prisma.historico.create({
      data: {
        empresaId: principal.id,
        entidade: "Sistema",
        entidadeId: EMPRESA_VIRTUS_ONLY,
        campo: "empresa",
        depois: "Virtus Imobiliária (slug: virtus)",
      },
    });
  }
}

async function main() {
  const existentes = await prisma.empresa.count();
  if (existentes > 0) {
    if (!process.argv.includes("--recriar")) {
      // Banco existente (produção inclusive): só completa o que faltar, nunca apaga nada.
      const empresasExistentes = await prisma.empresa.findMany({ select: { id: true }, orderBy: { criadoEm: "asc" } });
      for (const e of empresasExistentes) await garantirPadroes(e.id);
      if (empresasExistentes[0]) {
        await criarEquipeInicialUnicaVez(empresasExistentes[0].id);
        await criarCorrespondentesVirtusUnicaVez(empresasExistentes[0].id);
        await configurarEmpresaVirtusUnicaVez();
      }
      console.log("Banco existente: padrões de workflow conferidos. Nenhum dado foi apagado.");
      return;
    }
    // --recriar: apaga tudo. Só em desenvolvimento e só se não houver nenhum usuário real.
    if (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") {
      throw new Error("--recriar não é permitido em produção.");
    }
    const usuarios = await prisma.usuario.findMany({ select: { email: true } });
    const reais = usuarios.filter((u) => !DOMINIOS_DEMO.some((d) => u.email.toLowerCase().endsWith(d)));
    if (reais.length) {
      throw new Error(`--recriar bloqueado: o banco tem ${reais.length} usuário(s) real(is). Use um banco de desenvolvimento.`);
    }
    await limpar();
  }
  const senhaHash = await bcrypt.hash(SENHA, 10);

  // ── Empresa (tenant) ──
  const empresa = await prisma.empresa.create({
    data: {
      nome: "NT Imobiliária",
      slug: "nt",
      tipo: "IMOBILIARIA",
      plano: "profissional",
      statusAssinatura: "ATIVA",
      limiteUsuarios: 50,
      limiteLeads: 15_000,
      limiteEmpreendimentos: 40,
      valorMensal: 599,
    },
  });
  const E = empresa.id;

  // ── Situações de workflow (lead, pré-cadastro, reserva) e modelo de contrato ──
  const mapas = await garantirPadroes(E);
  const situacoes = mapas.LEAD;

  // ── Parceiros ──
  const imobiliaria = await prisma.imobiliaria.create({
    data: {
      empresaId: E,
      razaoSocial: "NT Negócios Imobiliários Ltda",
      nomeFantasia: "NT Imóveis",
      cnpj: "11222333000181",
      creci: "J-1234",
      email: "contato@ntimoveis.com.br",
      telefone: "7932110000",
    },
  });
  const correspondente = await prisma.correspondente.create({
    data: { empresaId: E, razaoSocial: "NT Crédito Imobiliário (CCA)", cnpj: "45723174000110", bancos: ["Caixa", "Banco do Brasil"] },
  });

  // ── Usuários ──
  const criarUsuario = (
    nome: string,
    email: string,
    perfis: ("GESTOR" | "IMOBILIARIA" | "CORRETOR" | "CORRESPONDENTE" | "PDV")[],
    extra: { imobiliariaId?: string; correspondenteId?: string; creci?: string; telefone?: string; superAdmin?: boolean } = {},
  ) =>
    prisma.usuario.create({
      data: { empresaId: E, nome, email, senhaHash, ...extra, perfis: { create: perfis.map((perfil) => ({ perfil })) } },
    });

  const gestorPrincipal = await criarUsuario("Bruno Freitas", "gestor@ntcrm.com.br", ["GESTOR", "CORRETOR"], {
    telefone: "79999990000",
  });
  await criarUsuario("Super Admin NT CRM", "superadmin@ntcrm.com.br", ["GESTOR"], {
    telefone: "79999999999",
    superAdmin: true,
  });
  const gerente = await criarUsuario("Juliana Moraes", "imobiliaria@ntcrm.com.br", ["IMOBILIARIA"], {
    imobiliariaId: imobiliaria.id,
    telefone: "79999990001",
  });
  const corretores = [
    await criarUsuario("Carlos Eduardo Silva", "corretor1@ntcrm.com.br", ["CORRETOR"], {
      imobiliariaId: imobiliaria.id,
      creci: "12345-F",
      telefone: "79999990002",
    }),
    await criarUsuario("Fernanda Rocha", "corretor2@ntcrm.com.br", ["CORRETOR"], {
      imobiliariaId: imobiliaria.id,
      creci: "23456-F",
      telefone: "79999990003",
    }),
  ];
  await criarUsuario("Patrícia Gomes", "pdv@ntcrm.com.br", ["PDV"], { telefone: "79999990004" });
  await criarUsuario("Ricardo Tavares", "correspondente@ntcrm.com.br", ["CORRESPONDENTE"], {
    correspondenteId: correspondente.id,
  });

  // ── Empreendimento: 2 etapas, 4 quadras, 40 unidades ──
  const empreendimento = await prisma.empreendimento.create({
    data: {
      empresaId: E,
      nome: "Residencial Vila Nova",
      cidade: "Aracaju",
      uf: "SE",
      endereco: "Av. Melício Machado, 1500 — Aruana",
      statusObra: "Em obras",
      percentualObra: 42,
      previsaoEntrega: new Date("2028-06-30T12:00:00-03:00"),
      descricao: "Casas de 2 e 3 quartos em condomínio fechado, com área de lazer completa.",
      imobiliarias: { create: { imobiliariaId: imobiliaria.id } },
      correspondentes: { create: { correspondenteId: correspondente.id } },
    },
  });

  // 40 situações: 22 disponíveis, 6 reservadas, 7 vendidas, 3 em processo, 2 bloqueadas
  const mapa: SituacaoUnidade[] = [
    ...Array<SituacaoUnidade>(22).fill("DISPONIVEL"),
    ...Array<SituacaoUnidade>(6).fill("RESERVADA"),
    ...Array<SituacaoUnidade>(7).fill("VENDIDA"),
    ...Array<SituacaoUnidade>(3).fill("EM_PROCESSO"),
    ...Array<SituacaoUnidade>(2).fill("BLOQUEADA"),
  ];
  // Embaralhamento determinístico
  const ordem = mapa.map((s, i) => ({ s, k: (i * 37 + 11) % 41 })).sort((a, b) => a.k - b.k).map((x) => x.s);

  let idx = 0;
  for (const [ei, nomeEtapa] of ["Etapa 1", "Etapa 2"].entries()) {
    const etapa = await prisma.etapa.create({ data: { empresaId: E, empreendimentoId: empreendimento.id, nome: nomeEtapa, ordem: ei } });
    for (const [bi, quadra] of (ei === 0 ? ["Quadra A", "Quadra B"] : ["Quadra C", "Quadra D"]).entries()) {
      const bloco = await prisma.bloco.create({ data: { empresaId: E, etapaId: etapa.id, nome: quadra, ordem: bi } });
      await prisma.unidade.createMany({
        data: Array.from({ length: 10 }, (_, n) => {
          const situacao = ordem[idx++];
          const tres = n % 3 === 0;
          return {
            empresaId: E,
            blocoId: bloco.id,
            numero: String(n + 1).padStart(2, "0"),
            tipologia: tres ? "Casa 3 quartos" : "Casa 2 quartos",
            areaPrivativa: tres ? 68.5 : 54.2,
            areaTotal: tres ? 72.0 : 57.8,
            areaTerreno: tres ? 160 : 140,
            fracaoIdeal: 0.025,
            situacao,
            motivoBloqueio: situacao === "BLOQUEADA" ? "Reservada para permuta com o terreneiro" : null,
          };
        }),
      });
    }
  }

  // ── Leads com interações e tarefas ──
  const textos: Record<TipoInteracao, string[]> = {
    ANOTACAO: ["Cliente prefere casa de esquina.", "Quer usar FGTS na entrada.", "Pediu planta da casa de 3 quartos."],
    WHATSAPP: ["Enviei o book do empreendimento.", "Cliente respondeu que vai ver com a esposa.", "Mandei a simulação por WhatsApp."],
    LIGACAO: ["Liguei, não atendeu.", "Conversamos sobre renda e entrada.", "Retornou a ligação, quer visitar no sábado."],
    EMAIL: ["Enviei a tabela de preços por e-mail."],
    VISITA: ["Visitou o decorado com a família. Gostou da quadra B.", "Visita no estande, interesse na casa 3 quartos."],
    SMS: ["Lembrete da visita enviado."],
    TAREFA: ["Tarefa registrada."],
  };
  const situacaoComVisita = new Set(["Visita realizada", "Pré-cadastro", "Com reserva", "Venda realizada"]);
  const leadsCriados = new Map<string, { id: string; pessoaId: string; corretorId: string; renda?: number }>();

  for (const [i, l] of LEADS.entries()) {
    const corretor = corretores[l.corretor];
    const criadoEm = dias(-l.criadoHa, 9 + (i % 8), (i * 7) % 60);
    const pessoa = await prisma.pessoa.create({
      data: {
        empresaId: E,
        nome: l.nome,
        telefone: l.tel,
        email: l.email,
        cpf: l.cpf,
        rendaFamiliar: l.renda,
        profissao: l.profissao,
        estadoCivil: l.estadoCivil,
        cidade: "Aracaju",
        uf: "SE",
        criadoEm,
      },
    });

    const interacoes: { tipo: TipoInteracao; texto: string; criadoEm: Date }[] = [];
    const n = Math.min(4, Math.floor(l.criadoHa / 3) + (l.criadoHa > 0 ? 1 : 0));
    const tipos: TipoInteracao[] = ["LIGACAO", "WHATSAPP", "ANOTACAO", "EMAIL"];
    for (let k = 0; k < n; k++) {
      const tipo = tipos[(i + k) % tipos.length];
      const ha = Math.max(0, l.criadoHa - Math.round(((k + 1) * l.criadoHa) / (n + 1)));
      interacoes.push({ tipo, texto: textos[tipo][(i + k) % textos[tipo].length], criadoEm: dias(-ha, 11 + k, 15) });
    }
    if (situacaoComVisita.has(l.situacao)) {
      interacoes.push({ tipo: "VISITA", texto: textos.VISITA[i % 2], criadoEm: dias(-Math.max(1, Math.floor(l.criadoHa / 2)), 15) });
    }

    const score = calcularScore(
      { telefone: l.tel, email: l.email, cpf: l.cpf, rendaFamiliar: l.renda, empreendimentoId: empreendimento.id, profissao: l.profissao, estadoCivil: l.estadoCivil, interacoes },
      agora,
    );

    const lead = await prisma.lead.create({
      data: {
        empresaId: E,
        pessoaId: pessoa.id,
        empreendimentoId: empreendimento.id,
        corretorId: corretor.id,
        imobiliariaId: imobiliaria.id,
        situacaoId: situacoes.get(l.situacao)!,
        origem: l.origem,
        midia: l.midia,
        pdv: l.pdv,
        tags: l.tags ?? [],
        score,
        motivoPerda: l.motivoPerda,
        criadoEm,
        interacoes: { create: interacoes.map((x) => ({ ...x, empresaId: E, usuarioId: corretor.id })) },
      },
    });

    leadsCriados.set(l.nome, { id: lead.id, pessoaId: pessoa.id, corretorId: corretor.id, renda: l.renda });

    // Tarefas: visitas agendadas, retornos de hoje e algumas atrasadas
    const tarefas: { titulo: string; tipo: TipoInteracao; dataHora: Date; prioridade: "BAIXA" | "MEDIA" | "ALTA"; concluida?: boolean }[] = [];
    if (l.situacao === "Visita agendada") tarefas.push({ titulo: `Visita ao decorado — ${l.nome.split(" ")[0]}`, tipo: "VISITA", dataHora: dias(1 + (i % 3), 10 + (i % 4)), prioridade: "ALTA" });
    if (["Novo", "Aguardando corretor", "Tentativa de contato 1"].includes(l.situacao)) tarefas.push({ titulo: "Primeiro contato", tipo: "LIGACAO", dataHora: dias(0, 14 + (i % 4)), prioridade: "ALTA" });
    if (["Tentativa de contato 2", "Em atendimento"].includes(l.situacao)) tarefas.push({ titulo: "Retornar ligação", tipo: "LIGACAO", dataHora: dias(-1 - (i % 2), 16), prioridade: "MEDIA" });
    if (l.situacao === "Pré-cadastro") tarefas.push({ titulo: "Cobrar documentos de renda", tipo: "TAREFA", dataHora: dias(2, 9), prioridade: "MEDIA" });
    if (l.situacao === "Visita realizada") tarefas.push({ titulo: "Enviar simulação", tipo: "WHATSAPP", dataHora: dias(-3, 10), prioridade: "MEDIA", concluida: true });
    for (const t of tarefas) {
      await prisma.tarefa.create({ data: { ...t, empresaId: E, leadId: lead.id, responsavelId: corretor.id } });
    }

    await prisma.historico.create({
      data: { empresaId: E, entidade: "Lead", entidadeId: lead.id, campo: "criado", depois: l.situacao, usuarioId: corretor.id, criadoEm },
    });
  }

  // ── Fase 2: tabela de preço, pré-cadastros e reservas coerentes com o espelho ──
  const series: Serie[] = [
    { tipo: "SINAL", percentual: 5, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 },
    { tipo: "MENSAL", percentual: 10, parcelas: 36, inicioMeses: 1, intervaloMeses: 1 },
    { tipo: "INTERMEDIARIA", percentual: 5, parcelas: 3, inicioMeses: 6, intervaloMeses: 6 },
    { tipo: "FINANCIAMENTO", percentual: 80, parcelas: 1, inicioMeses: 40, intervaloMeses: 1 },
  ];
  const unidades = await prisma.unidade.findMany({ where: { empresaId: E }, include: { bloco: true }, orderBy: [{ bloco: { nome: "asc" } }, { numero: "asc" }] });
  const precoDe = (tipologia: string, i: number) => (tipologia.includes("3") ? 289_900 : 239_900) + (i % 4) * 2_500;
  const tabela = await prisma.tabelaPreco.create({
    data: {
      empresaId: E,
      empreendimentoId: empreendimento.id,
      nome: "Tabela Dezembro/2026",
      vigenciaInicio: dias(-30, 0),
      indexador: "INCC",
      descontoMaximo: 3,
      itens: { create: unidades.map((u, i) => ({ unidadeId: u.id, valor: precoDe(u.tipologia, i) })) },
      series: { create: series.map((s, ordem) => ({ ...s, ordem })) },
    },
  });

  const sitPre = mapas.PRECADASTRO;
  const sitRes = mapas.RESERVA;
  const preCadastros = new Map<string, string>();
  const criarPre = async (nomeLead: string, situacao: string, extra: Record<string, unknown> = {}) => {
    const l = leadsCriados.get(nomeLead)!;
    const pc = await prisma.preCadastro.create({
      data: {
        empresaId: E,
        pessoaId: l.pessoaId,
        leadId: l.id,
        empreendimentoId: empreendimento.id,
        corretorId: l.corretorId,
        correspondenteId: correspondente.id,
        situacaoId: sitPre.get(situacao)!,
        rendaComprovada: l.renda ?? 4000,
        fgts: 12_000,
        entradaDisponivel: 8_000,
        banco: "Caixa",
        ...extra,
      },
    });
    preCadastros.set(nomeLead, pc.id);
    await prisma.historico.create({ data: { empresaId: E, entidade: "PreCadastro", entidadeId: pc.id, campo: "criado", depois: situacao, usuarioId: l.corretorId } });
  };
  await criarPre("Nelson Araújo Filho", "Aguardando correspondente");
  await criarPre("Olívia Rezende", "Em análise do correspondente");
  const aprovado = { valorAvaliacao: 290_000, valorFinanciamento: 230_000, subsidio: 0, prazoMeses: 360, taxaJuros: 8.16, parecer: "Aprovado na Caixa, enquadramento SBPE." };
  await criarPre("Paulo Sérgio Matos", "Aprovado", aprovado);
  await criarPre("Quitéria Alves", "Aprovado", aprovado);
  await criarPre("Rafael Costa Pinto", "Aprovado", aprovado);

  // Compradores sem lead (vendas antigas)
  const compradores = ["Antônio Carlos Lima", "Beatriz Moura", "Cícero Santana", "Daniela Freitas", "Edson Barbosa", "Fátima Rocha", "Gilberto Nunes", "Helena Prado", "Igor Matos", "Joana Cardoso", "Luiz Fernando Reis", "Mônica Tavares", "Otávio Brandão", "Priscila Andrade"];
  let iComprador = 0;
  const novoComprador = () =>
    prisma.pessoa.create({ data: { empresaId: E, nome: compradores[iComprador++ % compradores.length], telefone: `7998${String(7000000 + iComprador).padStart(7, "0")}`, cidade: "Aracaju", uf: "SE" } });

  const precoUnidade = new Map(unidades.map((u, i) => [u.id, precoDe(u.tipologia, i)]));
  const comLead = { RESERVADA: ["Paulo Sérgio Matos", "Quitéria Alves"], VENDIDA: ["Rafael Costa Pinto"], EM_PROCESSO: [] as string[] };
  for (const situacaoUnidade of ["RESERVADA", "EM_PROCESSO", "VENDIDA"] as const) {
    const alvo = unidades.filter((u) => u.situacao === situacaoUnidade);
    for (const [k, u] of alvo.entries()) {
      const nomeLead = comLead[situacaoUnidade][k];
      const l = nomeLead ? leadsCriados.get(nomeLead)! : null;
      const pessoaId = l ? l.pessoaId : (await novoComprador()).id;
      const corretorId = l ? l.corretorId : corretores[k % 2].id;
      const valor = precoUnidade.get(u.id)!;
      const situacao = situacaoUnidade === "RESERVADA" ? (k % 2 ? "Revisão de dados do cliente" : "Nova reserva") : situacaoUnidade === "EM_PROCESSO" ? "Validação de contrato" : "Vendida";
      const criada = dias(situacaoUnidade === "VENDIDA" ? -60 - k * 5 : situacaoUnidade === "EM_PROCESSO" ? -12 : -1 - k, 10);
      const reserva = await prisma.reserva.create({
        data: {
          empresaId: E,
          unidadeId: u.id,
          pessoaId,
          leadId: l?.id,
          preCadastroId: nomeLead ? preCadastros.get(nomeLead) : undefined,
          corretorId,
          imobiliariaId: imobiliaria.id,
          tabelaPrecoId: tabela.id,
          situacaoId: sitRes.get(situacao)!,
          valorTabela: valor,
          valorTotal: valor,
          validadeAte: new Date(criada.getTime() + 48 * 3_600_000),
          aprovada: situacaoUnidade !== "RESERVADA",
          aprovadaEm: situacaoUnidade !== "RESERVADA" ? criada : null,
          contratoAssinado: situacaoUnidade === "VENDIDA",
          ativa: situacaoUnidade !== "VENDIDA",
          criadoEm: criada,
          parcelas: { create: gerarParcelas(valor, series, criada) },
        },
      });
      await prisma.historico.create({ data: { empresaId: E, entidade: "Reserva", entidadeId: reserva.id, campo: "criada", depois: situacao, usuarioId: corretorId, criadoEm: criada } });
    }
  }

  // ── Fase 3: repasses e comissões das vendas concluídas ──
  const sitRep = mapas.REPASSE;
  const sitCom = mapas.COMISSAO;
  const regraGeral = await prisma.comissaoRegra.findFirstOrThrow({ where: { empresaId: E } });
  const etapasRepasse = ["Documentação", "Engenharia / avaliação", "Assinatura", "Registro em cartório", "Recurso liberado", "Recurso liberado", "Recurso liberado"];
  const vendidas = await prisma.reserva.findMany({ where: { empresaId: E, situacao: { finaliza: true } }, include: { parcelas: { where: { serie: "FINANCIAMENTO" } } }, orderBy: { criadoEm: "asc" } });
  const lote = await prisma.pagamentoLote.create({ data: { empresaId: E, descricao: "Comissões outubro/2026", dataPagamento: dias(-20, 12), total: 0, criadoPorId: corretores[0].id } });
  let totalLote = 0;
  for (const [k, v] of vendidas.entries()) {
    const etapa = etapasRepasse[k % etapasRepasse.length];
    const liberado = etapa === "Recurso liberado";
    const financiado = v.parcelas.reduce((a, p) => a + Number(p.valor), 0);
    const repasse = await prisma.repasse.create({
      data: {
        empresaId: E,
        reservaId: v.id,
        correspondenteId: correspondente.id,
        situacaoId: sitRep.get(etapa)!,
        banco: "Caixa",
        valorFinanciado: financiado,
        valorAvaliacao: Number(v.valorTotal) + 10_000,
        numeroContrato: ["Assinatura", "Registro em cartório", "Recurso liberado"].includes(etapa) ? `8.4444.${String(1000 + k)}` : null,
        dataAssinatura: ["Registro em cartório", "Recurso liberado"].includes(etapa) ? dias(-40 + k, 10) : null,
        dataRegistro: liberado ? dias(-30 + k, 10) : null,
        previsaoLiberacao: dias(liberado ? -25 + k : 20 + k * 5, 10),
        dataLiberacao: liberado ? dias(-25 + k, 10) : null,
        criadoEm: v.criadoEm,
      },
    });
    void repasse;
    const comissaoSit = liberado ? (k % 2 === 0 ? "Paga" : "Nota fiscal recebida") : "Prevista";
    for (const [beneficiario, perc] of [["IMOBILIARIA", 4], ["CORRETOR", 1.5]] as const) {
      const valor = Math.round(Number(v.valorTotal) * perc) / 100;
      const paga = comissaoSit === "Paga";
      if (paga) totalLote += valor;
      await prisma.comissao.create({
        data: {
          empresaId: E,
          reservaId: v.id,
          regraId: regraGeral.id,
          situacaoId: sitCom.get(comissaoSit)!,
          beneficiario,
          imobiliariaId: v.imobiliariaId,
          corretorId: beneficiario === "CORRETOR" ? v.corretorId : null,
          percentual: perc,
          valorBase: v.valorTotal,
          valor,
          notaFiscal: comissaoSit !== "Prevista" ? `NF ${2200 + k}` : null,
          pagoEm: paga ? dias(-20, 12) : null,
          loteId: paga ? lote.id : null,
        },
      });
    }
  }
  await prisma.pagamentoLote.update({ where: { id: lote.id }, data: { total: totalLote } });

  // ── Fase 4: fila de distribuição, plantão PDV, webhook e integrações em simulação ──
  await prisma.filaDistribuicao.create({
    data: {
      empresaId: E,
      nome: "Roleta Geral · Site e Portais",
      empreendimentoId: empreendimento.id,
      imobiliariaId: imobiliaria.id,
      ativa: true,
      prioridade: 10,
      membros: {
        create: corretores.map((c, ordem) => ({
          empresaId: E,
          corretorId: c.id,
          ordem,
          recebidos: ordem === 0 ? 3 : 2,
          ultimoRecebidoEm: dias(-1, 14 + ordem),
        })),
      },
    },
  });

  for (const [idx, c] of corretores.entries()) {
    await prisma.plantao.create({
      data: {
        empresaId: E,
        empreendimentoId: empreendimento.id,
        corretorId: c.id,
        status: "DISPONIVEL",
        posicao: idx + 1,
        atendimentos: idx === 0 ? 2 : 1,
        checkInEm: dias(0, 8, 30 + idx * 10),
      },
    });
  }

  const webhookSite = await prisma.webhookEntrada.create({
    data: {
      empresaId: E,
      nome: "Formulário do site institucional",
      origem: "Site",
      empreendimentoId: empreendimento.id,
      token: "demo-site-ntcrm-fase4",
      ativo: true,
      recebidos: 14,
      ultimoRecebidoEm: dias(0, 9, 15),
    },
  });

  await prisma.webhookEntrada.create({
    data: {
      empresaId: E,
      nome: "Meta Lead Ads (Instagram / Facebook)",
      origem: "Meta Ads",
      empreendimentoId: empreendimento.id,
      token: "demo-meta-ntcrm-fase4",
      ativo: true,
      recebidos: 22,
      ultimoRecebidoEm: dias(-1, 18, 40),
    },
  });

  await prisma.webhookLog.createMany({
    data: [
      {
        empresaId: E,
        webhookId: webhookSite.id,
        status: "SUCESSO",
        mensagem: `Atribuído a ${corretores[0].nome} (Roleta Geral · Site e Portais)`,
        payload: { nome: "Ana Paula Ribeiro", telefone: "79991230001", utm_source: "Google" },
        criadoEm: dias(0, 9, 15),
      },
      {
        empresaId: E,
        webhookId: webhookSite.id,
        status: "ERRO",
        mensagem: "Telefone inválido ou ausente no payload.",
        payload: { nome: "Teste sem telefone" },
        criadoEm: dias(-1, 15, 20),
      },
    ],
  });

  // Visitantes de hoje no PDV para popular a tela do estande imediatamente
  const visitantesHoje = [
    { nome: "Marcelo Nogueira", tel: "79998010001", email: "marcelo.n@email.com", corretor: corretores[0], hora: 9, min: 30 },
    { nome: "Tatiana Vasconcelos", tel: "79998010002", email: "tatiana.v@email.com", corretor: corretores[1], hora: 10, min: 45 },
  ];
  for (const v of visitantesHoje) {
    const pVis = await prisma.pessoa.create({
      data: { empresaId: E, nome: v.nome, telefone: v.tel, email: v.email, cidade: "Aracaju", uf: "SE" },
    });
    const leadVis = await prisma.lead.create({
      data: {
        empresaId: E,
        pessoaId: pVis.id,
        empreendimentoId: empreendimento.id,
        corretorId: v.corretor.id,
        imobiliariaId: imobiliaria.id,
        situacaoId: situacoes.get("Visita realizada")!,
        origem: "Estande / PDV",
        pdv: empreendimento.nome,
        score: 75,
        criadoEm: dias(0, v.hora, v.min),
      },
    });
    await prisma.interacao.create({
      data: {
        empresaId: E,
        leadId: leadVis.id,
        tipo: "VISITA",
        texto: `Recepção no estande (${empreendimento.nome}).`,
        usuarioId: v.corretor.id,
        criadoEm: dias(0, v.hora, v.min),
      },
    });
  }

  await prisma.integracaoConfig.createMany({
    data: [
      { empresaId: E, tipo: "WHATSAPP", provedor: "SIMULACAO", ativa: true, modoSimulacao: true, config: {} },
      { empresaId: E, tipo: "ASSINATURA_ELETRONICA", provedor: "SIMULACAO", ativa: true, modoSimulacao: true, config: {} },
    ],
  });

  await prisma.integracaoLog.createMany({
    data: [
      {
        empresaId: E,
        tipo: "WHATSAPP",
        provedor: "SIMULACAO",
        evento: "MENSAGEM_ENVIADA",
        destino: "79991230001",
        status: "SIMULADO",
        detalhes: "[Simulação] Mensagem de boas-vindas preparada para +5579991230001.",
        criadoEm: dias(0, 9, 20),
      },
      {
        empresaId: E,
        tipo: "ASSINATURA_ELETRONICA",
        provedor: "SIMULACAO",
        evento: "ENVELOPE_CRIADO",
        destino: "rafael.cp@email.com",
        status: "SIMULADO",
        detalhes: "[Simulação] Envelope de contrato criado para Rafael Costa Pinto.",
        criadoEm: dias(-5, 14, 10),
      },
    ],
  });

  // ── SaaS: faturas de exemplo + análises de IA ──
  await prisma.faturaSaaS.createMany({
    data: [
      {
        empresaId: E,
        competencia: "10/2026",
        plano: "Profissional",
        valor: 599,
        vencimento: dias(-25, 0),
        status: "PAGA",
        pagoEm: dias(-27, 11),
      },
      {
        empresaId: E,
        competencia: "11/2026",
        plano: "Profissional",
        valor: 599,
        vencimento: dias(5, 0),
        status: "ABERTA",
        linkPagamento: "https://cobranca.simulada.ntcrm/fat-demo-112026",
      },
    ],
  });

  await prisma.analiseIA.createMany({
    data: [
      {
        empresaId: E,
        tipo: "ATENDIMENTO_LEAD",
        provedor: "LOCAL_HEURISTICO",
        entrada: "Olá, tenho interesse no 2 quartos com FGTS e renda de R$ 6.000. Quero agendar visita!",
        resultado: {
          intencao: "VISITA",
          urgencia: "ALTA",
          tipologiaDesejada: "2 quartos",
          rendaEstimada: 6000,
          possuiFgts: true,
        },
        criadoEm: dias(-1, 11, 0),
      },
      {
        empresaId: E,
        tipo: "LEITURA_DOCUMENTO",
        provedor: "LOCAL_HEURISTICO",
        entrada: "HOLERITE · Funcionário: Paulo Sérgio Matos · CPF: 153.509.460-56 · Salário: R$ 6.100,00",
        resultado: {
          tipoDocumento: "COMPROVANTE_RENDA",
          nome: "Paulo Sérgio Matos",
          cpf: "15350946056",
          rendaMensal: 6100,
        },
        criadoEm: dias(-2, 16, 30),
      },
    ],
  });

  // ── Expansão comercial: materiais, comunicados, templates WhatsApp e imóveis avulsos ──
  await prisma.templateMensagem.createMany({
    data: [
      {
        empresaId: E,
        titulo: "Boas-vindas",
        texto: "Olá {{nome}}! Sou {{corretor}} da NT Imóveis. Recebi seu interesse no {{empreendimento}} e já separei as melhores unidades para você. Podemos falar agora?",
      },
      {
        empresaId: E,
        titulo: "Convite para decorado",
        texto: "Oi {{nome}}, tudo bem? Estamos com plantão especial no {{empreendimento}} esta semana! Posso agendar sua visita ao decorado?",
      },
      {
        empresaId: E,
        titulo: "Simulação com FGTS",
        texto: "Olá {{nome}}! Montei uma simulação facilitada para o {{empreendimento}} usando FGTS. Posso te enviar aqui pelo WhatsApp?",
      },
    ],
  });

  await prisma.materialEmpreendimento.createMany({
    data: [
      {
        empresaId: E,
        empreendimentoId: empreendimento.id,
        titulo: "Book de Vendas · Residencial Vila Nova",
        tipo: "BOOK",
        url: "https://nt-crm-eight.vercel.app/gestor/disponibilidade",
        descricao: "Apresentação completa com diferenciais, áreas comuns e memorial descritivo.",
      },
      {
        empresaId: E,
        empreendimentoId: empreendimento.id,
        titulo: "Plantas Humanizadas (2 e 3 quartos)",
        tipo: "PLANTA",
        url: "https://nt-crm-eight.vercel.app/gestor/tabelas-preco",
        descricao: "Plantas baixas em alta resolução para envio aos clientes.",
      },
    ],
  });

  await prisma.comunicado.createMany({
    data: [
      {
        empresaId: E,
        titulo: "Campanha de Dezembro: ITBI + Registro grátis",
        conteudo: "Todas as reservas aprovadas até 20/12 no Residencial Vila Nova ganham documentação gratuita e bônus de R$ 1.500 para o corretor na escritura!",
        destaque: true,
        autorId: gestorPrincipal.id,
        criadoEm: dias(-1, 9, 0),
      },
      {
        empresaId: E,
        titulo: "Novo fluxo de Proposta em PDF disponível",
        conteudo: "Agora você pode gerar a proposta comercial em PDF diretamente na ficha da reserva e enviar ao cliente em segundos.",
        destaque: false,
        autorId: gestorPrincipal.id,
        criadoEm: dias(-3, 14, 0),
      },
    ],
  });

  await prisma.imovelAvulso.createMany({
    data: [
      {
        empresaId: E,
        codigo: "AP-301",
        titulo: "Apartamento 3/4 com varanda gourmet nos Jardins",
        tipo: "Apartamento",
        finalidade: "VENDA",
        status: "DISPONIVEL",
        valorVenda: 685_000,
        condominio: 780,
        iptu: 1_400,
        areaUtil: 108,
        quartos: 3,
        suites: 1,
        banheiros: 3,
        vagas: 2,
        bairro: "Jardins",
        cidade: "Aracaju",
        uf: "SE",
        descricao: "Nascente total, móveis planejados, pronto para morar.",
        proprietarioNome: "Roberto Mendonça",
        publicarPortais: true,
        captadorId: corretores[0].id,
      },
      {
        empresaId: E,
        codigo: "CS-105",
        titulo: "Casa em condomínio fechado na Aruana",
        tipo: "Casa",
        finalidade: "AMBOS",
        status: "DISPONIVEL",
        valorVenda: 920_000,
        valorLocacao: 4_800,
        condominio: 650,
        areaUtil: 180,
        quartos: 4,
        suites: 2,
        banheiros: 4,
        vagas: 3,
        bairro: "Aruana",
        cidade: "Aracaju",
        uf: "SE",
        descricao: "Piscina privativa, espaço gourmet e energia solar.",
        proprietarioNome: "Cláudia Ferreira",
        publicarPortais: true,
        captadorId: corretores[1].id,
      },
    ],
  });

  // ── Fase 5: Portal do Cliente, boletos, etapas da obra, assistência e NPS ──
  const etapasObraDemo = [
    { nome: "Fundação", percentual: 100 },
    { nome: "Estrutura", percentual: 100 },
    { nome: "Alvenaria", percentual: 80 },
    { nome: "Instalações elétricas e hidráulicas", percentual: 45 },
    { nome: "Acabamento e fachada", percentual: 15 },
  ];
  for (const [ordem, eo] of etapasObraDemo.entries()) {
    await prisma.etapaObra.create({ data: { empresaId: E, empreendimentoId: empreendimento.id, ordem, ...eo } });
  }
  await prisma.empreendimento.update({ where: { id: empreendimento.id }, data: { percentualObra: 68 } });

  const vendaCliente = await prisma.reserva.findFirst({
    where: { empresaId: E, situacao: { finaliza: true } },
    include: { pessoa: true },
    orderBy: { criadoEm: "asc" },
  });
  if (vendaCliente) {
    await prisma.usuario.create({
      data: {
        empresaId: E,
        nome: vendaCliente.pessoa.nome,
        email: "cliente@ntcrm.com.br",
        senhaHash,
        telefone: vendaCliente.pessoa.telefone,
        pessoaId: vendaCliente.pessoaId,
        perfis: { create: { perfil: "CLIENTE" } },
      },
    });

    await prisma.boleto.createMany({
      data: [
        {
          empresaId: E,
          reservaId: vendaCliente.id,
          descricao: "SINAL · Parcela 1",
          nossoNumero: "2026000101",
          linhaDigitavel: "00190.20260 00101.000010 00000.000001 1 10600001449500",
          vencimento: dias(-25, 0),
          valor: 14_495,
          status: "PAGO",
          pagoEm: dias(-26, 11),
        },
        {
          empresaId: E,
          reservaId: vendaCliente.id,
          descricao: "MENSAL · Parcela 1",
          nossoNumero: "2026000102",
          linhaDigitavel: "00190.20260 00102.000010 00000.000001 1 10650000080528",
          vencimento: dias(10, 0),
          valor: 805.28,
          status: "ABERTO",
        },
        {
          empresaId: E,
          reservaId: vendaCliente.id,
          descricao: "MENSAL · Parcela 2",
          nossoNumero: "2026000103",
          linhaDigitavel: "00190.20260 00103.000010 00000.000001 1 10680000080528",
          vencimento: dias(40, 0),
          valor: 805.28,
          status: "ABERTO",
        },
      ],
    });

    await prisma.chamadoAssistencia.create({
      data: {
        empresaId: E,
        protocolo: "AT-2026-100001",
        reservaId: vendaCliente.id,
        pessoaId: vendaCliente.pessoaId,
        categoria: "Esquadrias",
        titulo: "Ajuste na fechadura da varanda",
        descricao: "A porta de correr da varanda está raspando levemente ao trancar.",
        prioridade: "MEDIA",
        status: "VISTORIA_AGENDADA",
        dataVistoria: dias(3, 14),
        prazoConclusao: dias(10, 18),
      },
    });

    await prisma.pesquisaSatisfacao.createMany({
      data: [
        {
          empresaId: E,
          reservaId: vendaCliente.id,
          pessoaId: vendaCliente.pessoaId,
          etapa: "COMPRA",
          nota: 10,
          comentario: "Atendimento excelente do início à assinatura do contrato!",
          respondidaEm: dias(-10, 15),
        },
        {
          empresaId: E,
          reservaId: vendaCliente.id,
          pessoaId: vendaCliente.pessoaId,
          etapa: "ENTREGA",
        },
      ],
    });
  }

  // ── Grupos de permissões de exemplo (Gestor, Imobiliária e Correspondente) ──
  const coordenadorDemo = await prisma.usuario.create({
    data: {
      empresaId: E,
      nome: "Rafael Coordenador",
      email: "coordenador@ntcrm.com.br",
      senhaHash,
      telefone: "79999990002",
      perfis: { create: { perfil: "COORDENADOR" } },
    },
  });

  await prisma.grupoPermissao.create({
    data: {
      empresaId: E,
      escopoPerfil: "GESTOR",
      nome: "Coordenação Comercial",
      descricao: "Pode ver todos os leads, transferir carteira, aprovar reservas e acompanhar metas.",
      permissoes: ["leads.ver_todos", "leads.transferir", "reservas.aprovar", "metas.gerenciar", "relatorios.exportar"],
      membros: { create: [{ usuarioId: coordenadorDemo.id }] },
    },
  });

  await prisma.grupoPermissao.create({
    data: {
      empresaId: E,
      escopoPerfil: "IMOBILIARIA",
      imobiliariaId: imobiliaria.id,
      nome: "Corretores Sênior",
      descricao: "Acesso ampliado a imóveis avulsos, pré-cadastros e criação de reservas.",
      permissoes: ["leads.criar", "disponibilidade.ver", "reservas.criar", "imoveis.gerenciar", "precadastro.analisar"],
      membros: corretores[0] ? { create: [{ usuarioId: corretores[0].id }] } : undefined,
    },
  });

  await prisma.grupoPermissao.create({
    data: {
      empresaId: E,
      escopoPerfil: "CORRESPONDENTE",
      correspondenteId: correspondente.id,
      nome: "Analistas de Crédito Pleno",
      descricao: "Validação de documentos, aprovação de pré-cadastros e movimentação de repasses.",
      permissoes: ["precadastro.analisar", "precadastro.aprovar", "repasse.gerenciar", "documentos.validar"],
    },
  });

  // ── Suite Enterprise demo (Chaves, Financeiro, Índices, Seguros, Treinamentos) ──
  await prisma.chaveMovimentacao.createMany({
    data: [
      { empresaId: E, codigoChave: "CH-201", imovelTitulo: "Residencial Vila Nova · Un. 201", responsavelNome: "Carlos Eduardo Silva", finalidade: "Visita", status: "EMPRESTADA" },
      { empresaId: E, codigoChave: "CH-AV1", imovelTitulo: "Apto Vista Mar Atalaia", responsavelNome: "Fernanda Rocha", finalidade: "Fotos", status: "DEVOLVIDA", devolvidaEm: dias(-1, 16) },
    ],
  });
  await prisma.lancamentoFinanceiro.createMany({
    data: [
      { empresaId: E, tipo: "RECEITA", categoria: "Comissões", descricao: "Comissão Venda Unid. 101", valor: 12760, vencimento: dias(-2, 0), pagoEm: dias(-2, 10), status: "PAGO", contaBancaria: "Inter PJ" },
      { empresaId: E, tipo: "DESPESA", categoria: "Marketing", descricao: "Tráfego Pago Meta Ads", valor: 1850, vencimento: dias(5, 0), status: "ABERTO", contaBancaria: "Inter PJ" },
    ],
  });
  await prisma.indiceReajuste.createMany({
    data: [
      { empresaId: E, sigla: "INCC", competencia: "2026-10", percentual: 0.42 },
      { empresaId: E, sigla: "INCC", competencia: "2026-11", percentual: 0.51 },
      { empresaId: E, sigla: "IPCA", competencia: "2026-11", percentual: 0.39 },
      { empresaId: E, sigla: "IGPM", competencia: "2026-11", percentual: 0.64 },
    ],
  });
  await prisma.seguroImobiliario.create({
    data: {
      empresaId: E,
      tipo: "FIANCA",
      seguradora: "Porto Seguro",
      apolice: "PS-2026-8841",
      clienteNome: "Ana Paula Ribeiro",
      imovelReferencia: "Apto Vista Mar Atalaia",
      valorPremio: 1450,
      vigenciaInicio: dias(-30, 0),
      vigenciaFim: dias(335, 0),
      status: "ATIVO",
    },
  });
  await prisma.treinamentoVideo.createMany({
    data: [
      { empresaId: E, titulo: "Primeiros passos no NT CRM (Tour Completo)", categoria: "Sistema NT CRM", urlVideo: "https://nt-crm-eight.vercel.app", duracao: "06 min", descricao: "Conheça o Kanban por mês, Match Inteligente, Proposta PDF e Central de Mensagens." },
      { empresaId: E, titulo: "Como usar o Estudo de Mercado para fechar exclusividade", categoria: "Captação", urlVideo: "https://nt-crm-eight.vercel.app", duracao: "08 min", descricao: "Roteiro prático para apresentar o laudo de avaliação ao proprietário." },
    ],
  });

  // ── Metas mensais (gamificação comercial) ──
  const competenciaAtual = new Date().toISOString().slice(0, 7);
  await prisma.metaComercial.createMany({
    data: [
      { empresaId: E, corretorId: null, competencia: competenciaAtual, metaVgv: 1800000, metaVendas: 6 },
      ...(corretores[0] ? [{ empresaId: E, corretorId: corretores[0].id, competencia: competenciaAtual, metaVgv: 650000, metaVendas: 2 }] : []),
      ...(corretores[1] ? [{ empresaId: E, corretorId: corretores[1].id, competencia: competenciaAtual, metaVgv: 550000, metaVendas: 2 }] : []),
    ],
  });

  // ── Notificações de exemplo ──
  for (const c of corretores) {
    await prisma.notificacao.create({
      data: { empresaId: E, usuarioId: c.id, titulo: "Bem-vindo ao NT CRM", texto: "Seus leads e sua agenda já estão disponíveis." },
    });
  }
  await prisma.notificacao.create({
    data: { empresaId: E, usuarioId: gerente.id, titulo: "Novo lead da equipe", texto: "Ana Paula Ribeiro chegou pelo site." },
  });

  // ── Segunda empresa (prova de isolamento multi-empresa) ──
  const outra = await prisma.empresa.create({ data: { nome: "Imobiliária Exemplo (outra empresa)", slug: "exemplo", plano: "teste" } });
  const situacaoOutra = await prisma.workflowSituacao.findFirstOrThrow({ where: { id: (await garantirPadroes(outra.id)).LEAD.get("Novo")! } });
  const gestorOutra = await prisma.usuario.create({
    data: { empresaId: outra.id, nome: "Gestor Exemplo", email: "gestor@exemplo.com.br", senhaHash, perfis: { create: { perfil: "GESTOR" } } },
  });
  const pessoaOutra = await prisma.pessoa.create({ data: { empresaId: outra.id, nome: "Cliente da Outra Empresa", telefone: "11988887777" } });
  await prisma.lead.create({
    data: { empresaId: outra.id, pessoaId: pessoaOutra.id, situacaoId: situacaoOutra.id, origem: "Site", corretorId: gestorOutra.id },
  });

  await prisma.historico.create({
    data: { empresaId: E, entidade: "Sistema", entidadeId: RECRIACAO_DEMO, campo: "seed", depois: "dados de demonstração criados" },
  });

  console.log("Seed concluído. Usuários (senha: %s):", SENHA);
  for (const e of ["gestor@ntcrm.com.br (GESTOR + CORRETOR)", "imobiliaria@ntcrm.com.br", "corretor1@ntcrm.com.br", "corretor2@ntcrm.com.br", "pdv@ntcrm.com.br", "correspondente@ntcrm.com.br", "gestor@exemplo.com.br (outra empresa)"]) {
    console.log("  -", e);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
