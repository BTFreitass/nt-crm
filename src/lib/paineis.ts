import type { Perfil } from "@/generated/prisma/enums";
import type { ChaveModulo } from "@/lib/modulos";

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

export type ItemMenu = { titulo: string; href?: string; fase?: number; modulo?: ChaveModulo; itens?: ItemMenu[] };

/** Remove do menu os itens e subitens pertencentes a módulos desativados pela empresa. */
export function filtrarMenuPorModulos(itens: ItemMenu[], desativados: readonly string[]): ItemMenu[] {
  if (!desativados.length) return itens;
  const off = new Set(desativados);
  const saida: ItemMenu[] = [];
  for (const item of itens) {
    if (item.modulo && off.has(item.modulo)) continue;
    if (item.itens) {
      const filhos = filtrarMenuPorModulos(item.itens, desativados);
      if (filhos.length === 0) continue;
      saida.push({ ...item, itens: filhos });
    } else {
      saida.push(item);
    }
  }
  return saida;
}

/** Menu superior por painel (módulos com dropdown, como no CV). `fase` = disponível na fase N. */
export function menuDoPainel(perfil: Perfil, modulosDesativados: readonly string[] = []): ItemMenu[] {
  const base = PAINEIS[perfil].rota;
  const leads: ItemMenu = {
    titulo: "Leads",
    modulo: "leads",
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
      { titulo: "Espelho de vendas", href: `${base}/disponibilidade`, modulo: "disponibilidade" },
      { titulo: "Tabelas de preço", href: `${base}/tabelas-preco`, modulo: "disponibilidade" },
      ...(perfil === "GESTOR" || perfil === "COORDENADOR" || perfil === "IMOBILIARIA" || perfil === "CORRETOR"
        ? [
            { titulo: "Imóveis avulsos", href: `${base}/imoveis`, modulo: "imoveis_avulsos" as ChaveModulo },
            { titulo: "Materiais e avisos", href: `${base}/materiais`, modulo: "materiais" as ChaveModulo },
          ]
        : []),
      ...(perfil === "GESTOR" || perfil === "CORRETOR"
        ? [
            { titulo: "Avaliador de imóveis (PDF)", href: `${base}/avaliador`, modulo: "avaliador" as ChaveModulo },
            { titulo: "Quadro de chaves", href: `${base}/chaves`, modulo: "chaves" as ChaveModulo },
            { titulo: "Academia e treinamentos", href: `${base}/treinamentos`, modulo: "treinamentos" as ChaveModulo },
          ]
        : []),
    ],
  };
  const agenda: ItemMenu = { titulo: "Agenda", href: `${base}/agenda`, modulo: "agenda" };
  const reservas: ItemMenu = {
    titulo: "Reservas",
    modulo: "reservas",
    itens: [
      { titulo: "Lista", href: `${base}/reservas` },
      { titulo: "Andamento (kanban)", href: `${base}/reservas/kanban` },
      { titulo: "Nova reserva", href: `${base}/disponibilidade?situacao=DISPONIVEL` },
    ],
  };
  const preCadastros: ItemMenu = {
    titulo: "Pré-cadastros",
    modulo: "precadastros",
    itens: [
      { titulo: "Lista", href: `${base}/pre-cadastros` },
      { titulo: "Andamento (kanban)", href: `${base}/pre-cadastros/kanban` },
    ],
  };

  let bruto: ItemMenu[];
  switch (perfil) {
    case "CORRETOR":
      bruto = [
        { titulo: "Início", href: base },
        { titulo: "Meu Desempenho", href: `${base}/dashboards`, modulo: "dashboards" },
        leads,
        preCadastros,
        disponibilidade,
        reservas,
        {
          titulo: "Financeiro",
          itens: [
            { titulo: "Minhas comissões", href: `${base}/comissoes`, modulo: "comissoes" },
            { titulo: "Repasses", href: `${base}/repasses`, modulo: "repasses" },
            { titulo: "Locações", href: `${base}/locacoes`, modulo: "locacoes" },
            { titulo: "Consórcios", href: `${base}/consorcios`, modulo: "consorcios" },
            { titulo: "Simulador de financiamento", href: `${base}/simulador`, modulo: "simulador" },
          ],
        },
        agenda,
      ];
      break;
    case "COORDENADOR":
      bruto = [
        { titulo: "Início", href: base },
        { titulo: "Dashboards", href: `${base}/dashboards`, modulo: "dashboards" },
        leads,
        preCadastros,
        disponibilidade,
        reservas,
        { titulo: "Equipe", href: `${base}/equipe` },
        { titulo: "Metas", href: `${base}/metas`, modulo: "metas" },
        {
          titulo: "Financeiro",
          itens: [
            { titulo: "Comissões", href: `${base}/comissoes`, modulo: "comissoes" },
            { titulo: "Repasses", href: `${base}/repasses`, modulo: "repasses" },
            { titulo: "Consórcios", href: `${base}/consorcios`, modulo: "consorcios" },
          ],
        },
        agenda,
      ];
      break;
    case "IMOBILIARIA":
      bruto = [
        { titulo: "Início", href: base },
        { titulo: "Dashboards", href: `${base}/dashboards`, modulo: "dashboards" },
        leads,
        preCadastros,
        disponibilidade,
        reservas,
        { titulo: "Equipe", href: `${base}/equipe` },
        { titulo: "Grupos e permissões", href: `${base}/grupos` },
        {
          titulo: "Financeiro",
          itens: [
            { titulo: "Comissões", href: `${base}/comissoes`, modulo: "comissoes" },
            { titulo: "Repasses", href: `${base}/repasses`, modulo: "repasses" },
            { titulo: "Locações", href: `${base}/locacoes`, modulo: "locacoes" },
            { titulo: "Consórcios", href: `${base}/consorcios`, modulo: "consorcios" },
          ],
        },
        agenda,
      ];
      break;
    case "GESTOR":
      bruto = [
        { titulo: "Início", href: base },
        { titulo: "Dashboards", href: `${base}/dashboards`, modulo: "dashboards" },
        {
          titulo: "Leads",
          modulo: "leads",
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
            { titulo: "Pré-cadastros", href: `${base}/pre-cadastros`, modulo: "precadastros" },
            { titulo: "Pré-cadastros (kanban)", href: `${base}/pre-cadastros/kanban`, modulo: "precadastros" },
            { titulo: "Reservas", href: `${base}/reservas`, modulo: "reservas" },
            { titulo: "Reservas (kanban)", href: `${base}/reservas/kanban`, modulo: "reservas" },
            { titulo: "Tabelas de preço", href: `${base}/tabelas-preco`, modulo: "disponibilidade" },
            { titulo: "Modelos de contrato", href: `${base}/contratos/modelos`, modulo: "contratos" },
            { titulo: "Assinatura eletrônica", href: `${base}/assinaturas`, modulo: "contratos" },
            { titulo: "Plantão / PDV", href: `${base}/plantao`, modulo: "plantao" },
            { titulo: "Metas e gamificação", href: `${base}/metas`, modulo: "metas" },
          ],
        },
        {
          titulo: "Pós-venda",
          itens: [
            { titulo: "Repasses", href: `${base}/repasses`, modulo: "repasses" },
            { titulo: "Repasses (kanban)", href: `${base}/repasses/kanban`, modulo: "repasses" },
            { titulo: "Comissões", href: `${base}/comissoes`, modulo: "comissoes" },
            { titulo: "Regras de comissão", href: `${base}/comissoes/regras`, modulo: "comissoes" },
            { titulo: "Lotes de pagamento", href: `${base}/comissoes/lotes`, modulo: "comissoes" },
            { titulo: "Financeiro interno", href: `${base}/financeiro`, modulo: "financeiro" },
            { titulo: "Locações", href: `${base}/locacoes`, modulo: "locacoes" },
            { titulo: "Consórcios", href: `${base}/consorcios`, modulo: "consorcios" },
            { titulo: "Índices (INCC/IPCA/IGP-M)", href: `${base}/indices`, modulo: "indices" },
            { titulo: "Seguros imobiliários", href: `${base}/seguros`, modulo: "seguros" },
            { titulo: "Assistência técnica", href: `${base}/pos-venda/assistencia`, modulo: "pos_venda" },
            { titulo: "Pesquisas (NPS)", href: `${base}/pos-venda/pesquisas`, modulo: "pos_venda" },
          ],
        },
        { titulo: "Relatórios", href: `${base}/relatorios`, modulo: "relatorios" },
        { titulo: "IA", href: `${base}/ia`, modulo: "ia" },
        agenda,
        {
          titulo: "Configurações",
          itens: [
            { titulo: "Módulos e ferramentas", href: `${base}/configuracoes/modulos` },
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
      break;
    case "CORRESPONDENTE":
      bruto = [
        { titulo: "Início", href: base },
        preCadastros,
        {
          titulo: "Repasses",
          modulo: "repasses",
          itens: [
            { titulo: "Lista", href: `${base}/repasses` },
            { titulo: "Andamento (kanban)", href: `${base}/repasses/kanban` },
          ],
        },
        disponibilidade,
        { titulo: "Equipe", href: `${base}/equipe` },
        { titulo: "Grupos e permissões", href: `${base}/grupos` },
        { titulo: "Consórcios", href: `${base}/consorcios`, modulo: "consorcios" },
        { titulo: "Simulador", href: `${base}/simulador`, modulo: "simulador" },
      ];
      break;
    case "CONSORCIO":
      bruto = [
        { titulo: "Dashboard", href: `${base}/dashboard`, modulo: "dashboards" },
        {
          titulo: "Simulações",
          modulo: "consorcios",
          itens: [
            { titulo: "Simulador Pro (3 modos)", href: `${base}/simulador`, modulo: "simulador" },
            { titulo: "Minhas Simulações", href: `${base}/simulacoes`, modulo: "consorcios" },
            { titulo: "Administradoras e Grupos", href: `${base}/grupos`, modulo: "consorcios" },
          ],
        },
        {
          titulo: "Cotas",
          modulo: "consorcios",
          itens: [
            { titulo: "Cotas cadastradas", href: base },
            { titulo: "Andamento (Kanban)", href: `${base}/kanban` },
          ],
        },
        {
          titulo: "Leads",
          modulo: "leads",
          itens: [
            { titulo: "Meus leads", href: `${base}/leads` },
            { titulo: "Kanban de leads", href: `${base}/leads/kanban` },
            { titulo: "Novo lead", href: `${base}/leads/novo` },
          ],
        },
        { titulo: "Comissões", href: `${base}/comissoes`, modulo: "comissoes" },
        agenda,
      ];
      break;
    case "PDV":
      bruto = [
        { titulo: "Início", href: base },
        disponibilidade,
        { titulo: "Recepção", href: `${base}/recepcao`, modulo: "plantao" },
        { titulo: "Corretor da vez", href: `${base}/corretor-da-vez`, modulo: "plantao" },
      ];
      break;
    case "CLIENTE":
      bruto = [
        { titulo: "Início", href: base },
        { titulo: "Minhas unidades", href: `${base}/unidades` },
        { titulo: "Financeiro", href: `${base}/financeiro`, modulo: "financeiro" },
        { titulo: "Obra", href: `${base}/obra` },
        { titulo: "Chamados", href: `${base}/chamados`, modulo: "pos_venda" },
      ];
      break;
  }
  return filtrarMenuPorModulos(bruto, modulosDesativados);
}
