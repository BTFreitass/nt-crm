export interface AjudaTela {
  titulo: string;
  resumo: string;
  dica?: string;
}

const AJUDA_POR_SUFIXO: Array<{ teste: (path: string) => boolean; ajuda: AjudaTela }> = [
  {
    teste: (p) => p.endsWith("/consorcios"),
    ajuda: {
      titulo: "Consórcios Imobiliários (Planilha Virtus)",
      resumo: "Simule cartas de crédito com embutido, adesão na 1ª ou diluída, seguro 0,061%, parcela reduzida e tabela pós-contemplação (Sorteio, Fixo 25%, Fixo 50%, Lance Livre e Máximo), e acompanhe cotas e lances.",
    },
  },
  {
    teste: (p) => p.endsWith("/locacoes"),
    ajuda: {
      titulo: "Gestão de Locações",
      resumo: "Controle contratos de aluguel, taxa de administração, repasse líquido ao proprietário, reajustes (IGP-M/IPCA/INCC) e vistorias.",
    },
  },
  {
    teste: (p) => p.endsWith("/configuracoes/identidade"),
    ajuda: {
      titulo: "Identidade Visual (White-Label)",
      resumo: "Personalize a logo, o nome comercial e a cor principal da sua empresa com contraste automático acessível (WCAG) em painéis, modais, propostas e Vitrine Pública.",
    },
  },
  {
    teste: (p) => p.endsWith("/mensagens"),
    ajuda: {
      titulo: "Central de Mensagens e Chat Direto da Equipe",
      resumo: "Converse em tempo real por Pré-cadastro, Repasse, Reserva ou em Chat Direto 1-para-1 com corretores, gestores e correspondentes — com áudio e prints.",
      dica: "Use o botão 'Falar com corretor / equipe' para iniciar um chat privado sem precisar abrir ficha de cliente.",
    },
  },
  {
    teste: (p) => p.endsWith("/avaliador"),
    ajuda: {
      titulo: "Avaliador de Imóveis (Estudo de Mercado PDF)",
      resumo: "Calcula o valor sugerido de venda e locação comparando o R$/m² da sua carteira e gera um laudo imprimível.",
      dica: "Clique em 'Imprimir / Salvar Laudo PDF' para apresentar ao proprietário na reunião de captação.",
    },
  },
  {
    teste: (p) => p.endsWith("/assinaturas"),
    ajuda: {
      titulo: "Assinatura Eletrônica Nativa",
      resumo: "Gere links com expiração de 15 dias e confirmação obrigatória de CPF para clientes assinarem propostas e autorizações pelo celular, com auditoria de IP, SHA-256 e revogação.",
    },
  },
  {
    teste: (p) => p.endsWith("/chaves"),
    ajuda: {
      titulo: "Quadro de Chaves",
      resumo: "Controle em tempo real de retirada e devolução de chaves para visitas, vistorias e fotos.",
    },
  },
  {
    teste: (p) => p.endsWith("/financeiro"),
    ajuda: {
      titulo: "Financeiro Interno (Contas a Pagar / Receber)",
      resumo: "Controle despesas (tráfego pago, aluguel, equipe), receitas e saldo previsto x realizado da imobiliária.",
    },
  },
  {
    teste: (p) => p.endsWith("/indices"),
    ajuda: {
      titulo: "Índices de Reajuste (INCC · IPCA · IGP-M)",
      resumo: "Cadastre índices mensais e calcule a correção acumulada de parcelas de obra ou contratos de aluguel.",
    },
  },
  {
    teste: (p) => p.endsWith("/seguros"),
    ajuda: {
      titulo: "Seguros Imobiliários",
      resumo: "Gerencie apólices e cotações de Seguro Fiança, Incêndio e Habitacional com controle de vigência.",
    },
  },
  {
    teste: (p) => p.endsWith("/treinamentos"),
    ajuda: {
      titulo: "Academia & Treinamentos",
      resumo: "Biblioteca interna de vídeos curtos e playbooks comerciais para treinar novos corretores.",
    },
  },
  {
    teste: (p) => p.endsWith("/dashboards"),
    ajuda: {
      titulo: "Dashboards Executivos",
      resumo: "Painel visual de VGV vendido, valor em negociação, conversão, funil com valores em R$ e evolução mensal.",
      dica: "Clique em 'Personalizar dashboard' para ocultar/exibir blocos e segure e arraste para reordenar.",
    },
  },
  {
    teste: (p) => p.includes("/leads/kanban"),
    ajuda: {
      titulo: "Kanban de Leads",
      resumo: "Acompanhe visualmente cada etapa dos atendimentos com quantidade, valor estimado do imóvel e parcela mensal.",
      dica: "Segure e arraste qualquer card para outra coluna e use o filtro de mês no topo para não esquecer leads antigos.",
    },
  },
  {
    teste: (p) => p.includes("/leads/importar"),
    ajuda: {
      titulo: "Importar Leads (CSV)",
      resumo: "Suba planilhas de leads em lote com deduplicação automática por CPF, telefone ou e-mail.",
      dica: "Baixe o modelo pronto na tela e ative a distribuição automática na roleta.",
    },
  },
  {
    teste: (p) => p.includes("/leads/novo"),
    ajuda: {
      titulo: "Novo Lead (Cadastro Rápido)",
      resumo: "Cadastre rapidamente um interessado informando Nome, Telefone, Origem e Empreendimento. Os dados bancários completos só são exigidos ao abrir um Pré-cadastro.",
      dica: "Se informar a renda familiar, o Match Inteligente já calcula os imóveis ideais automaticamente.",
    },
  },
  {
    teste: (p) => /\/leads\/[^/]+$/.test(p),
    ajuda: {
      titulo: "Ficha do Lead",
      resumo: "Histórico completo, tarefas, templates de WhatsApp em 1 clique e Match Inteligente de imóveis compatíveis.",
      dica: "Marque 2 ou 3 imóveis no Match Inteligente para gerar um link comparativo lado a lado e enviar no WhatsApp.",
    },
  },
  {
    teste: (p) => p.endsWith("/leads"),
    ajuda: {
      titulo: "Gestão de Leads",
      resumo: "Lista completa de clientes interessados com filtros por situação, empreendimento, origem e corretor.",
      dica: "Alterne para a visão Kanban quando quiser mover leads arrastando entre colunas.",
    },
  },
  {
    teste: (p) => p.endsWith("/funil"),
    ajuda: {
      titulo: "Funil de Vendas",
      resumo: "Mostra a taxa de conversão entre cada etapa do atendimento até o fechamento da venda.",
      dica: "Identifique em qual etapa mais leads ficam parados para melhorar o treinamento da equipe.",
    },
  },
  {
    teste: (p) => p.includes("/disponibilidade"),
    ajuda: {
      titulo: "Espelho de Vendas",
      resumo: "Mapa em tempo real de todas as unidades (disponíveis, reservadas, em processo, vendidas ou bloqueadas).",
      dica: "Clique em qualquer unidade disponível para ver o valor de tabela ou iniciar uma reserva segura.",
    },
  },
  {
    teste: (p) => p.includes("/tabelas-preco"),
    ajuda: {
      titulo: "Tabelas de Preço",
      resumo: "Gerencie valores por unidade, vigência, indexadores (INCC/IPCA) e condições padrão de pagamento.",
      dica: "Somente tabelas ativas aparecem no Espelho de Vendas, Match Inteligente e Vitrine Pública.",
    },
  },
  {
    teste: (p) => p.includes("/imoveis"),
    ajuda: {
      titulo: "Imóveis Avulsos e Revenda",
      resumo: "Carteira de imóveis de terceiros (venda e locação) integrada ao feed XML (ZAP, VivaReal, OLX) e à Vitrine Pública.",
      dica: "Use os botões no topo para abrir sua Vitrine Pública ou enviar o link 'Anuncie seu Imóvel' a proprietários.",
    },
  },
  {
    teste: (p) => p.includes("/materiais"),
    ajuda: {
      titulo: "Materiais e Avisos",
      resumo: "Central de books, plantas, tabelas em PDF e comunicados internos para toda a equipe comercial.",
    },
  },
  {
    teste: (p) => p.includes("/pre-cadastros"),
    ajuda: {
      titulo: "Pré-cadastros e Análise de Crédito",
      resumo: "Envio de documentação e análise financeira junto ao correspondente bancário (CCA) antes da reserva.",
      dica: "Use o chat interno do pré-cadastro: todas as mensagens e mudanças do correspondente geram notificação.",
    },
  },
  {
    teste: (p) => p.includes("/reservas"),
    ajuda: {
      titulo: "Reservas e Propostas",
      resumo: "Controle de reservas com trava única (impede duplicidade), aprovação comercial, proposta PDF e contrato.",
      dica: "No Kanban de reservas, segure e arraste o card para avançar a etapa da venda.",
    },
  },
  {
    teste: (p) => p.includes("/repasses"),
    ajuda: {
      titulo: "Repasses Bancários",
      resumo: "Acompanhamento de contrato bancário, registro em cartório e liquidação junto ao banco financiador.",
      dica: "Correspondentes e gestores podem movimentar as etapas arrastando os cards no Kanban.",
    },
  },
  {
    teste: (p) => p.includes("/comissoes"),
    ajuda: {
      titulo: "Comissões e Lotes de Pagamento",
      resumo: "Cálculo automático de comissões por regra, divisão corretor/imobiliária e fechamento de lotes financeiros.",
    },
  },
  {
    teste: (p) => p.includes("/metas"),
    ajuda: {
      titulo: "Metas e Gamificação",
      resumo: "Termômetro mensal de VGV da empresa, metas individuais por corretor e pódio Ouro/Prata/Bronze em tempo real.",
      dica: "Defina a meta geral e individual no formulário ao lado para engajar a equipe.",
    },
  },
  {
    teste: (p) => p.includes("/ia"),
    ajuda: {
      titulo: "Assistente de IA (SDR + Documentos)",
      resumo: "Qualifica mensagens de clientes gerando resposta pronta para WhatsApp e extrai dados de documentos automaticamente.",
      dica: "Acompanhe sua franquia mensal no topo; se atingir o limite, o motor local gratuito continua funcionando.",
    },
  },
  {
    teste: (p) => p.includes("/configuracoes/grupos") || p.endsWith("/grupos"),
    ajuda: {
      titulo: "Grupos e Permissões",
      resumo: "Crie grupos personalizados de acesso e escolha exatamente o que cada membro da sua equipe pode fazer.",
      dica: "Clique no lápis de um grupo existente para editar permissões ou adicionar/remover usuários.",
    },
  },
  {
    teste: (p) => p.includes("/configuracoes/workflow"),
    ajuda: {
      titulo: "Workflow (Etapas do Kanban)",
      resumo: "Personalize as colunas dos Kanbans, cores, prazos de SLA e campos obrigatórios de cada processo.",
      dica: "Segure e arraste as linhas para mudar a ordem das colunas do Kanban.",
    },
  },
  {
    teste: (p) => p.includes("/configuracoes/distribuicao"),
    ajuda: {
      titulo: "Filas e Roleta de Leads",
      resumo: "Configure a distribuição automática e justa de leads novos entre os corretores ativos.",
    },
  },
  {
    teste: (p) => p.includes("/configuracoes/webhooks"),
    ajuda: {
      titulo: "Webhooks e Vencimentos",
      resumo: "Integre leads vindos de Meta Ads, Google Ads ou site externo diretamente para a roleta do CRM.",
    },
  },
  {
    teste: (p) => p.includes("/configuracoes/plano"),
    ajuda: {
      titulo: "Plano e Cobrança",
      resumo: "Acompanhe limites de usuários, leads e empreendimentos, faturas e upgrade de plano SaaS.",
    },
  },
  {
    teste: (p) => p.includes("/equipe") || p.includes("/usuarios"),
    ajuda: {
      titulo: "Usuários e Equipe",
      resumo: "Cadastre, edite, ative ou desative membros da sua equipe e defina seus perfis de acesso.",
    },
  },
  {
    teste: (p) => p.includes("/simulador"),
    ajuda: {
      titulo: "Simulador de Financiamento (MCMV + FGTS)",
      resumo: "Calcule parcela estimada (Price/SAC), enquadramento Minha Casa Minha Vida, subsídio e poder de compra.",
      dica: "Clique em 'Enviar no WhatsApp' para mandar o resumo formatado direto para o cliente.",
    },
  },
  {
    teste: (p) => p.includes("/agenda"),
    ajuda: {
      titulo: "Agenda estilo Google Calendar",
      resumo: "Agende reuniões, visitas e compromissos com Gestor ou Coordenador. Horários ocupados da liderança ficam protegidos contra sobreposição automaticamente.",
      dica: "Clique direto em qualquer horário livre da grade semanal/diária ou selecione um Gestor/Coordenador na lateral para ver sua disponibilidade.",
    },
  },
  {
    teste: (p) => p.includes("/plantao") || p.includes("/recepcao") || p.includes("/corretor-da-vez"),
    ajuda: {
      titulo: "Plantão / Ponto de Venda (PDV)",
      resumo: "Controle a recepção do estande, check-in de corretores e rotação justa do Corretor da Vez.",
    },
  },
  {
    teste: (p) => p.includes("/relatorios"),
    ajuda: {
      titulo: "Relatórios Gerenciais",
      resumo: "Consolide resultados comerciais e exporte planilhas CSV/Excel em 1 clique.",
    },
  },
  {
    teste: (p) => p.startsWith("/cliente"),
    ajuda: {
      titulo: "Portal do Cliente",
      resumo: "Área do comprador para acompanhar unidades, 2ª via de boletos, evolução da obra e assistência técnica.",
    },
  },
];

export function obterAjudaDaRota(pathname: string): AjudaTela {
  const achado = AJUDA_POR_SUFIXO.find((item) => item.teste(pathname));
  if (achado) return achado.ajuda;
  return {
    titulo: "Início do Painel",
    resumo: "Resumo rápido do seu dia com contadores de leads, radar de leads esfriando (+48h), agenda e atalhos principais.",
    dica: "Use a lupa (Ctrl+K) no topo para achar qualquer lead, cliente ou ferramenta em segundos.",
  };
}
