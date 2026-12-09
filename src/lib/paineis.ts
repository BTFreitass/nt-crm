import type { Perfil } from "@/generated/prisma/enums";

export const TODOS_OS_PERFIS: Perfil[] = [
  "GESTOR",
  "COORDENADOR",
  "IMOBILIARIA",
  "CORRETOR",
  "CORRESPONDENTE",
  "CONSORCIO",
  "PDV",
  "CLIENTE",
];

/** Perfis que o usuário pode abrir. Somente o Super-Admin acessa todos os 8 painéis livremente. */
export function perfisAcessiveis(perfis: Perfil[], superAdmin = false): Perfil[] {
  return superAdmin ? TODOS_OS_PERFIS : perfis;
}

/** Rota base e nome de cada painel. */
export const PAINEIS: Record<Perfil, { rota: string; nome: string; descricao: string }> = {
  GESTOR: { rota: "/gestor", nome: "Gestor", descricao: "Administração, cadastros e relatórios" },
  COORDENADOR: { rota: "/coordenador", nome: "Coordenador", descricao: "Coordenação de vendas, equipe e metas" },
  IMOBILIARIA: { rota: "/imobiliaria", nome: "Imobiliária", descricao: "Leads e resultados da sua equipe" },
  CORRETOR: { rota: "/corretor", nome: "Corretor", descricao: "Seus leads, agenda e disponibilidade" },
  CORRESPONDENTE: { rota: "/correspondente", nome: "Correspondente", descricao: "Análise de crédito e repasse" },
  CONSORCIO: { rota: "/consorcio", nome: "Consórcio", descricao: "Simulador Virtus, cotas, lances e contemplações" },
  PDV: { rota: "/pdv", nome: "Ponto de Venda", descricao: "Recepção do estande e corretor da vez" },
  CLIENTE: { rota: "/cliente", nome: "Portal do Cliente", descricao: "Suas unidades, boletos e obra" },
};

export const ROTA_PARA_PERFIL: { prefixo: string; perfil: Perfil }[] = (
  Object.entries(PAINEIS) as [Perfil, (typeof PAINEIS)[Perfil]][]
).map(([perfil, p]) => ({ prefixo: p.rota, perfil }));

export function perfilDaRota(pathname: string): Perfil | null {
  const achado = ROTA_PARA_PERFIL.find((r) => pathname === r.prefixo || pathname.startsWith(r.prefixo + "/"));
  return achado?.perfil ?? null;
}

export type ItemMenu = { titulo: string; href?: string; fase?: number; itens?: ItemMenu[] };

/** Menu superior por painel (módulos com dropdown, como no CV). `fase` = disponível na fase N. */
export function menuDoPainel(perfil: Perfil): ItemMenu[] {
  const base = PAINEIS[perfil].rota;
  const leads: ItemMenu = {
    titulo: "Leads",
    itens: [
      { titulo: "Gestão de leads", href: `${base}/leads` },
      { titulo: "Andamento (kanban)", href: `${base}/leads/kanban` },
      { titulo: "Novo lead", href: `${base}/leads/novo` },
      { titulo: "Funil de vendas", href: `${base}/funil` },
    ],
  };
  const disponibilidade: ItemMenu = {
    titulo: "Disponibilidade",
    itens: [
      { titulo: "Espelho de vendas", href: `${base}/disponibilidade` },
      { titulo: "Tabelas de preço", href: `${base}/tabelas-preco` },
      ...(perfil === "GESTOR" || perfil === "COORDENADOR" || perfil === "IMOBILIARIA" || perfil === "CORRETOR"
        ? [
            { titulo: "Imóveis avulsos", href: `${base}/imoveis` },
            { titulo: "Materiais e avisos", href: `${base}/materiais` },
          ]
        : []),
      ...(perfil === "GESTOR" || perfil === "CORRETOR"
        ? [
            { titulo: "Avaliador de imóveis (PDF)", href: `${base}/avaliador` },
            { titulo: "Quadro de chaves", href: `${base}/chaves` },
            { titulo: "Academia e treinamentos", href: `${base}/treinamentos` },
          ]
        : []),
    ],
  };
  const agenda: ItemMenu = { titulo: "Agenda", href: `${base}/agenda` };
  const reservas: ItemMenu = {
    titulo: "Reservas",
    itens: [
      { titulo: "Lista", href: `${base}/reservas` },
      { titulo: "Andamento (kanban)", href: `${base}/reservas/kanban` },
      { titulo: "Nova reserva", href: `${base}/disponibilidade?situacao=DISPONIVEL` },
    ],
  };
  const preCadastros: ItemMenu = {
    titulo: "Pré-cadastros",
    itens: [
      { titulo: "Lista", href: `${base}/pre-cadastros` },
      { titulo: "Andamento (kanban)", href: `${base}/pre-cadastros/kanban` },
    ],
  };

  switch (perfil) {
    case "CORRETOR":
      return [
        { titulo: "Início", href: base },
        { titulo: "Meu Desempenho", href: `${base}/dashboards` },
        leads,
        preCadastros,
        disponibilidade,
        reservas,
        {
          titulo: "Financeiro",
          itens: [
            { titulo: "Minhas comissões", href: `${base}/comissoes` },
            { titulo: "Repasses", href: `${base}/repasses` },
            { titulo: "Locações", href: `${base}/locacoes` },
            { titulo: "Consórcios", href: `${base}/consorcios` },
            { titulo: "Simulador de financiamento", href: `${base}/simulador` },
          ],
        },
        agenda,
      ];
    case "COORDENADOR":
      return [
        { titulo: "Início", href: base },
        { titulo: "Dashboards", href: `${base}/dashboards` },
        leads,
        preCadastros,
        disponibilidade,
        reservas,
        { titulo: "Equipe", href: `${base}/equipe` },
        { titulo: "Metas", href: `${base}/metas` },
        {
          titulo: "Financeiro",
          itens: [
            { titulo: "Comissões", href: `${base}/comissoes` },
            { titulo: "Repasses", href: `${base}/repasses` },
            { titulo: "Consórcios", href: `${base}/consorcios` },
          ],
        },
        agenda,
      ];
    case "IMOBILIARIA":
      return [
        { titulo: "Início", href: base },
        { titulo: "Dashboards", href: `${base}/dashboards` },
        leads,
        preCadastros,
        disponibilidade,
        reservas,
        { titulo: "Equipe", href: `${base}/equipe` },
        { titulo: "Grupos e permissões", href: `${base}/grupos` },
        {
          titulo: "Financeiro",
          itens: [
            { titulo: "Comissões", href: `${base}/comissoes` },
            { titulo: "Repasses", href: `${base}/repasses` },
            { titulo: "Locações", href: `${base}/locacoes` },
            { titulo: "Consórcios", href: `${base}/consorcios` },
          ],
        },
        agenda,
      ];
    case "GESTOR":
      return [
        { titulo: "Início", href: base },
        { titulo: "Dashboards", href: `${base}/dashboards` },
        {
          titulo: "Leads",
          itens: [
            ...(leads.itens ?? []),
            { titulo: "Importar planilha (CSV)", href: `${base}/leads/importar` },
          ],
        },
        disponibilidade,
        {
          titulo: "Cadastros",
          itens: [
            { titulo: "Empreendimentos", href: `${base}/empreendimentos` },
            { titulo: "Usuários e imobiliárias", href: `${base}/usuarios` },
            { titulo: "Correspondentes", href: `${base}/correspondentes` },
          ],
        },
        {
          titulo: "Venda",
          itens: [
            { titulo: "Pré-cadastros", href: `${base}/pre-cadastros` },
            { titulo: "Pré-cadastros (kanban)", href: `${base}/pre-cadastros/kanban` },
            { titulo: "Reservas", href: `${base}/reservas` },
            { titulo: "Reservas (kanban)", href: `${base}/reservas/kanban` },
            { titulo: "Tabelas de preço", href: `${base}/tabelas-preco` },
            { titulo: "Modelos de contrato", href: `${base}/contratos/modelos` },
            { titulo: "Assinatura eletrônica", href: `${base}/assinaturas` },
            { titulo: "Plantão / PDV", href: `${base}/plantao` },
            { titulo: "Metas e gamificação", href: `${base}/metas` },
          ],
        },
        {
          titulo: "Pós-venda",
          itens: [
            { titulo: "Repasses", href: `${base}/repasses` },
            { titulo: "Repasses (kanban)", href: `${base}/repasses/kanban` },
            { titulo: "Comissões", href: `${base}/comissoes` },
            { titulo: "Regras de comissão", href: `${base}/comissoes/regras` },
            { titulo: "Lotes de pagamento", href: `${base}/comissoes/lotes` },
            { titulo: "Financeiro interno", href: `${base}/financeiro` },
            { titulo: "Locações", href: `${base}/locacoes` },
            { titulo: "Consórcios", href: `${base}/consorcios` },
            { titulo: "Índices (INCC/IPCA/IGP-M)", href: `${base}/indices` },
            { titulo: "Seguros imobiliários", href: `${base}/seguros` },
            { titulo: "Assistência técnica", href: `${base}/pos-venda/assistencia` },
            { titulo: "Pesquisas (NPS)", href: `${base}/pos-venda/pesquisas` },
          ],
        },
        { titulo: "Relatórios", href: `${base}/relatorios` },
        { titulo: "IA", href: `${base}/ia` },
        agenda,
        {
          titulo: "Configurações",
          itens: [
            { titulo: "Identidade visual (White-Label)", href: `${base}/configuracoes/identidade` },
            { titulo: "Workflow", href: `${base}/configuracoes/workflow` },
            { titulo: "Grupos e permissões", href: `${base}/configuracoes/grupos` },
            { titulo: "Filas e roleta", href: `${base}/configuracoes/distribuicao` },
            { titulo: "Webhooks e vencimentos", href: `${base}/configuracoes/webhooks` },
            { titulo: "Integrações", href: `${base}/configuracoes/integracoes` },
            { titulo: "Plano e cobrança", href: `${base}/configuracoes/plano` },
          ],
        },
      ];
    case "CORRESPONDENTE":
      return [
        { titulo: "Início", href: base },
        preCadastros,
        {
          titulo: "Repasses",
          itens: [
            { titulo: "Lista", href: `${base}/repasses` },
            { titulo: "Andamento (kanban)", href: `${base}/repasses/kanban` },
          ],
        },
        disponibilidade,
        { titulo: "Equipe", href: `${base}/equipe` },
        { titulo: "Grupos e permissões", href: `${base}/grupos` },
        { titulo: "Consórcios", href: `${base}/consorcios` },
        { titulo: "Simulador", href: `${base}/simulador` },
      ];
    case "CONSORCIO":
      return [
        { titulo: "Início (Cotas)", href: base },
        { titulo: "Simulador", href: `${base}/simulador` },
        { titulo: "Andamento (Kanban)", href: `${base}/kanban` },
        {
          titulo: "Leads",
          itens: [
            { titulo: "Meus leads", href: `${base}/leads` },
            { titulo: "Kanban de leads", href: `${base}/leads/kanban` },
            { titulo: "Novo lead", href: `${base}/leads/novo` },
          ],
        },
        agenda,
      ];
    case "PDV":
      return [
        { titulo: "Início", href: base },
        disponibilidade,
        { titulo: "Recepção", href: `${base}/recepcao` },
        { titulo: "Corretor da vez", href: `${base}/corretor-da-vez` },
      ];
    case "CLIENTE":
      return [
        { titulo: "Início", href: base },
        { titulo: "Minhas unidades", href: `${base}/unidades` },
        { titulo: "Financeiro", href: `${base}/financeiro` },
        { titulo: "Obra", href: `${base}/obra` },
        { titulo: "Chamados", href: `${base}/chamados` },
      ];
  }
}
