/**
 * Catálogo de módulos e ferramentas que o Gestor / Super-Admin pode habilitar ou desabilitar
 * na barra de navegação de TODOS os painéis da imobiliária.
 *
 * "Início", "Cadastros" e "Configurações" permanecem sempre ativos para evitar bloqueio de acesso.
 */
export type GrupoModulo = "Menus Principais" | "Venda & Crédito" | "Financeiro & Pós-venda" | "Ferramentas Extras";

export interface DefinicaoModulo {
  chave: ChaveModulo;
  nome: string;
  descricao: string;
  grupo: GrupoModulo;
}

export const CATALOGO_MODULOS = [
  // Menus Principais
  {
    chave: "dashboards",
    nome: "Dashboards e Desempenho",
    descricao: "Painéis executivos, Funil Personalizado, KPIs e Meu Desempenho dos corretores.",
    grupo: "Menus Principais",
  },
  {
    chave: "leads",
    nome: "Leads (Gestão, Kanban e Funil)",
    descricao: "Menu Leads, lista de clientes, Kanban de leads, Funil de vendas e importação CSV.",
    grupo: "Menus Principais",
  },
  {
    chave: "disponibilidade",
    nome: "Disponibilidade (Espelho e Tabelas)",
    descricao: "Espelho de vendas e tabelas de preço dos empreendimentos.",
    grupo: "Menus Principais",
  },
  {
    chave: "relatorios",
    nome: "Relatórios",
    descricao: "Exportação de relatórios gerenciais e planilhas.",
    grupo: "Menus Principais",
  },
  {
    chave: "ia",
    nome: "Inteligência Artificial (IA)",
    descricao: "Aba de análises e assistente de IA no painel do Gestor.",
    grupo: "Menus Principais",
  },
  {
    chave: "agenda",
    nome: "Agenda e Tarefas",
    descricao: "Compromissos, visitas agendadas e lembretes em todos os painéis.",
    grupo: "Menus Principais",
  },

  // Venda & Crédito
  {
    chave: "precadastros",
    nome: "Pré-cadastros (Análise de Crédito)",
    descricao: "Pastas de clientes, envio de documentos e Kanban do Correspondente.",
    grupo: "Venda & Crédito",
  },
  {
    chave: "reservas",
    nome: "Reservas",
    descricao: "Fluxo de reservas de unidades, lista e Kanban de reservas.",
    grupo: "Venda & Crédito",
  },
  {
    chave: "contratos",
    nome: "Contratos e Assinatura Eletrônica",
    descricao: "Modelos de contrato e envio para assinatura digital.",
    grupo: "Venda & Crédito",
  },
  {
    chave: "plantao",
    nome: "Plantão / PDV",
    descricao: "Recepção de estande e controle de corretor da vez.",
    grupo: "Venda & Crédito",
  },
  {
    chave: "metas",
    nome: "Metas e Gamificação",
    descricao: "Metas comerciais da equipe e acompanhamento de atingimento.",
    grupo: "Venda & Crédito",
  },
  {
    chave: "simulador",
    nome: "Simulador de Financiamento",
    descricao: "Simulador de parcelas e financiamento bancário.",
    grupo: "Venda & Crédito",
  },

  // Financeiro & Pós-venda
  {
    chave: "repasses",
    nome: "Repasses",
    descricao: "Acompanhamento de repasse bancário (lista e Kanban).",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "comissoes",
    nome: "Comissões",
    descricao: "Cálculo de comissões, regras e lotes de pagamento.",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "financeiro",
    nome: "Financeiro Interno",
    descricao: "Contas a pagar/receber e fluxo financeiro interno.",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "locacoes",
    nome: "Locações",
    descricao: "Gestão de contratos de aluguel e imóveis para locação.",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "consorcios",
    nome: "Consórcios",
    descricao: "Cotas, simulador de consórcio, lances e contemplações.",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "pos_venda",
    nome: "Pós-venda (Assistência e NPS)",
    descricao: "Chamados de assistência técnica e pesquisas de satisfação (NPS).",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "indices",
    nome: "Índices (INCC / IPCA / IGP-M)",
    descricao: "Tabela de índices de correção monetária.",
    grupo: "Financeiro & Pós-venda",
  },
  {
    chave: "seguros",
    nome: "Seguros Imobiliários",
    descricao: "Controle de apólices e seguros vinculados.",
    grupo: "Financeiro & Pós-venda",
  },

  // Ferramentas Extras
  {
    chave: "imoveis_avulsos",
    nome: "Imóveis Avulsos (Terceiros)",
    descricao: "Carteira de imóveis usados/avulsos fora de empreendimentos.",
    grupo: "Ferramentas Extras",
  },
  {
    chave: "materiais",
    nome: "Materiais e Avisos",
    descricao: "Biblioteca de materiais de divulgação e comunicados.",
    grupo: "Ferramentas Extras",
  },
  {
    chave: "avaliador",
    nome: "Avaliador de Imóveis (PDF)",
    descricao: "Gerador de parecer/avaliação de imóveis em PDF.",
    grupo: "Ferramentas Extras",
  },
  {
    chave: "chaves",
    nome: "Quadro de Chaves",
    descricao: "Controle de retirada e devolução de chaves de imóveis.",
    grupo: "Ferramentas Extras",
  },
  {
    chave: "treinamentos",
    nome: "Academia e Treinamentos",
    descricao: "Vídeos e trilhas de treinamento para corretores.",
    grupo: "Ferramentas Extras",
  },
  {
    chave: "mensagens",
    nome: "Central de Mensagens (Chat)",
    descricao: "Ícone de chat rápido no topo e na barra mobile.",
    grupo: "Ferramentas Extras",
  },
  {
    chave: "calculadora",
    nome: "Calculadora Rápida",
    descricao: "Ícone de calculadora financeira no topo do sistema.",
    grupo: "Ferramentas Extras",
  },
] as const;

export type ChaveModulo = (typeof CATALOGO_MODULOS)[number]["chave"];

export const CHAVES_MODULO_VALIDAS = new Set<string>(CATALOGO_MODULOS.map((m) => m.chave));

/** Preset "Modo Enxuto": desativa módulos secundários e mantém o essencial do dia a dia da imobiliária. */
export const MODULOS_DESATIVADOS_MODO_ENXUTO: ChaveModulo[] = [
  "ia",
  "plantao",
  "contratos",
  "financeiro",
  "locacoes",
  "pos_venda",
  "indices",
  "seguros",
  "avaliador",
  "chaves",
  "treinamentos",
];

export type ModulosPorPerfil = Partial<Record<string, string[]>>;

export function normalizarModulosPorPerfil(raw: unknown): ModulosPorPerfil {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const saida: ModulosPorPerfil = {};
  for (const [perfil, lista] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(lista)) {
      const validos = [...new Set(lista.filter((x): x is string => typeof x === "string" && CHAVES_MODULO_VALIDAS.has(x)))];
      if (validos.length > 0) saida[perfil] = validos;
    }
  }
  return saida;
}

/** Retorna a união dos módulos desativados globalmente + desativados especificamente para o perfil ativo. */
export function obterModulosDesativadosEfetivos(
  globais: readonly string[] | null | undefined,
  porPerfil: unknown,
  perfil: string,
): string[] {
  const mapa = normalizarModulosPorPerfil(porPerfil);
  const doPerfil = mapa[perfil] ?? [];
  return [...new Set([...(globais ?? []), ...doPerfil])];
}


export type PresetModulosPerfil = {
  id: string;
  nome: string;
  descricao: string;
  desativados: ChaveModulo[];
};

export const PRESETS_MODULOS_PERFIL: PresetModulosPerfil[] = [
  {
    id: "imobiliaria_mcmv",
    nome: "Imobiliária MCMV / Lançamentos",
    descricao: "Foco em captação de leads, pré-cadastros CCA, reservas, espelho de vendas e repasses.",
    desativados: ["locacoes", "consorcios", "chaves", "avaliador", "seguros", "indices", "pos_venda", "financeiro"],
  },
  {
    id: "revenda_locacao",
    nome: "Revenda & Locação",
    descricao: "Ideal para imóveis de terceiros, portais XML, locações, chaves, avaliador e seguros.",
    desativados: ["plantao", "consorcios", "repasses", "pos_venda", "disponibilidade", "reservas"],
  },
  {
    id: "consorcio_credito",
    nome: "Consórcios & Crédito",
    descricao: "Painel enxuto focado em leads, simuladores, cotas de consórcio, agenda e comissões.",
    desativados: [
      "disponibilidade",
      "reservas",
      "repasses",
      "plantao",
      "locacoes",
      "imoveis_avulsos",
      "chaves",
      "avaliador",
      "seguros",
      "indices",
      "pos_venda",
      "contratos",
      "materiais",
    ],
  },
  {
    id: "completo",
    nome: "Operação Completa (Tudo ativo)",
    descricao: "Todos os módulos e ferramentas habilitados na barra de navegação.",
    desativados: [],
  },
];

export function obterPresetModulos(id: string): PresetModulosPerfil | undefined {
  return PRESETS_MODULOS_PERFIL.find((p) => p.id === id);
}

/** Retorna o ID do preset que coincide exatamente com a lista de módulos desativados (ou null). */
export function detectarPresetAtivo(desativados: readonly string[]): string | null {
  const atual = new Set(desativados.filter((k) => CHAVES_MODULO_VALIDAS.has(k)));
  for (const preset of PRESETS_MODULOS_PERFIL) {
    if (preset.desativados.length !== atual.size) continue;
    if (preset.desativados.every((k) => atual.has(k))) return preset.id;
  }
  return null;
}
