import type { Perfil } from "@/generated/prisma/enums";
import type { ChaveModulo } from "@/lib/modulos";
import { PAINEIS } from "@/lib/paineis";

export type IconeTour =
  | "sparkles"
  | "home"
  | "kanban"
  | "folder"
  | "building"
  | "calendar"
  | "chart"
  | "wallet"
  | "calculator"
  | "search"
  | "bell"
  | "message"
  | "settings"
  | "users"
  | "trophy"
  | "shield"
  | "compass";

export interface PassoTour {
  id: string;
  categoria: string;
  titulo: string;
  subtitulo: string;
  descricao: string;
  oqueFazer: string[];
  dicaPro: string;
  rota?: string;
  alvoTour?: string;
  modulo?: ChaveModulo;
  icone: IconeTour;
}

export const EVENTO_ABRIR_TOUR = "ntcrm:abrir-tour";

export function chaveStorageTour(usuarioId: string, perfil: Perfil): string {
  return `ntcrm_tour_visto_v1_${usuarioId}_${perfil}`;
}

function passoAtalhosTopo(id: string): PassoTour {
  return {
    id,
    categoria: "Barra Superior",
    titulo: "Atalhos rápidos sempre à mão",
    subtitulo: "Busca global, mensagens, notificações, suporte e ajuda",
    descricao:
      "A barra superior acompanha você em todas as telas do sistema para encontrar qualquer cliente, conversar com a equipe ou tirar dúvidas em segundos.",
    oqueFazer: [
      "Use a lupa (ou Ctrl+K) para buscar leads, pastas ou telas rapidamente",
      "Abra a Central de Mensagens para conversar com Correspondente e equipe",
      "Ative o sininho de Push PWA para receber alertas mesmo com o navegador fechado",
      "Use o ícone de suporte para abrir chamado privado de erro com print ou áudio",
    ],
    dicaPro: "Sempre que quiser rever este guia ou entender uma tela específica, clique em Tour ou no botão '?' no topo.",
    alvoTour: "atalhos-topo",
    icone: "compass",
  };
}

function montarPassosPorPerfil(perfil: Perfil): PassoTour[] {
  const base = PAINEIS[perfil].rota;

  switch (perfil) {
    case "GESTOR":
      return [
        {
          id: "gestor-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Painel do Gestor",
          subtitulo: "Visão completa da sua imobiliária ou incorporadora",
          descricao:
            "Aqui você controla o ciclo inteiro: captação de leads, crédito bancário, espelho de vendas, reservas, comissões, pós-venda, equipe e personalização White-Label.",
          oqueFazer: [
            "Percorra os passos para conhecer cada módulo do sistema",
            "Use 'Abrir esta tela no modo guiado' para ver a tela real enquanto lê",
            "Alterne para 'Ver mapa de telas' se quiser pular direto para algum recurso",
          ],
          dicaPro: "Este tour abre só no primeiro acesso, mas fica sempre disponível no botão Tour no topo e no menu do seu avatar.",
          icone: "sparkles",
        },
        {
          id: "gestor-inicio",
          categoria: "Dia a Dia",
          titulo: "Início e Resumo do Dia",
          subtitulo: "Prioridades e radar comercial em tempo real",
          descricao:
            "A tela inicial reúne o Resumo do Dia (compromissos, pastas pendentes e leads parados), contadores rápidos, ranking de corretores, radar anti-perda (+48h) e checklist de configuração.",
          oqueFazer: [
            "Clique nos indicadores do Resumo do Dia para ir direto à fila",
            "Acompanhe o Radar Anti-Perda e reaqueça leads no WhatsApp em 1 clique",
            "Confira alertas de limite do plano e aniversariantes próximos",
          ],
          dicaPro: "Os contadores de leads abrem a lista já filtrada naquela situação.",
          rota: base,
          icone: "home",
        },
        {
          id: "gestor-dashboards",
          categoria: "Indicadores",
          titulo: "Dashboards e Funil Personalizado",
          subtitulo: "VGV, conversão, DRE e produtividade da equipe",
          descricao:
            "Visualize vendas fechadas, volume em negociação, funil completo com valores em R$, ROI por canal, produtividade do correspondente (CCA) e evolução mensal.",
          oqueFazer: [
            "Compare taxas de conversão por etapa e identifique gargalos",
            "Filtre por período ou equipe para preparar reuniões mensais",
            "Personalize a ordem e visibilidade dos blocos do painel",
          ],
          dicaPro: "Use o modo 'Personalizar dashboard' para deixar os KPIs que mais importam no topo.",
          rota: `${base}/dashboards`,
          modulo: "dashboards",
          icone: "chart",
        },
        {
          id: "gestor-leads-kanban",
          categoria: "Vendas",
          titulo: "Leads e Kanban em Tempo Real",
          subtitulo: "Atendimento organizado com atualização ao vivo",
          descricao:
            "Gerencie todos os contatos vindos de Meta Ads, site, vitrine, webhooks ou CSV. O Kanban atualiza automaticamente sem precisar dar F5 e exibe temperatura do lead e etiquetas coloridas.",
          oqueFazer: [
            "Arraste os cards entre colunas para avançar o atendimento",
            "Filtre por mês, corretor, empreendimento, etiqueta ou parados (>24h)",
            "Use o Power Dialer e ações em massa direto na barra superior",
          ],
          dicaPro: "Clique em 'Personalizar Kanban' para criar, renomear, colorir ou reordenar colunas.",
          rota: `${base}/leads/kanban`,
          modulo: "leads",
          icone: "kanban",
        },
        {
          id: "gestor-precadastros",
          categoria: "Crédito",
          titulo: "Pré-cadastros (Pastas de Crédito)",
          subtitulo: "Fluxo integrado com o correspondente bancário (CCA)",
          descricao:
            "Centralize pastas de financiamento, checklist de documentos, parecer do banco e chat direto entre corretor, gestor e correspondente.",
          oqueFazer: [
            "Suba novas pastas e envie o link público para o cliente mandar documentos",
            "Baixe todos os arquivos da pasta em .ZIP ou use leitura automática (OCR)",
            "Registre observações quando faltar documentação e acompanhe alertas",
          ],
          dicaPro: "É possível habilitar o anexo direto no topo de etapas específicas (como QV) nas colunas do Kanban.",
          rota: `${base}/pre-cadastros/kanban`,
          modulo: "precadastros",
          icone: "folder",
        },
        {
          id: "gestor-disponibilidade",
          categoria: "Estoque",
          titulo: "Espelho de Vendas e Imóveis",
          subtitulo: "Unidades de lançamentos e carteira de revenda",
          descricao:
            "Veja em tempo real quais unidades estão disponíveis, reservadas, em processo, vendidas ou bloqueadas, além das tabelas de preço e imóveis avulsos integrados aos portais XML.",
          oqueFazer: [
            "Clique em uma unidade disponível para consultar valor ou reservar",
            "Mantenha tabelas de preço ativas para alimentar o Match Inteligente",
            "Gerencie imóveis de revenda, vitrine pública e feed ZAP/VivaReal/OLX",
          ],
          dicaPro: "O link da Vitrine Pública e 'Anuncie seu Imóvel' já enviam leads direto para a roleta.",
          rota: `${base}/disponibilidade`,
          modulo: "disponibilidade",
          icone: "building",
        },
        {
          id: "gestor-reservas",
          categoria: "Fechamento",
          titulo: "Reservas e Contratos",
          subtitulo: "Trava única de unidade e assinatura eletrônica",
          descricao:
            "Controle propostas e reservas evitando venda duplicada, aprove condições comerciais, gere contratos a partir de modelos e colha assinatura digital.",
          oqueFazer: [
            "Acompanhe reservas pendentes de aprovação ou próximas do vencimento",
            "Arraste cards no Kanban de reservas para avançar até a venda",
            "Envie contratos para assinatura eletrônica com trilha de auditoria",
          ],
          dicaPro: "Reservas vencidas são liberadas automaticamente pelo cron diário.",
          rota: `${base}/reservas/kanban`,
          modulo: "reservas",
          icone: "shield",
        },
        {
          id: "gestor-financeiro",
          categoria: "Financeiro & Pós-venda",
          titulo: "Comissões, Repasses e Financeiro",
          subtitulo: "Da regra de comissão ao fluxo de caixa",
          descricao:
            "Automatize o cálculo e lotes de pagamento de comissões, acompanhe repasses bancários no Kanban e gerencie contas a pagar/receber, locações e pós-venda.",
          oqueFazer: [
            "Configure regras de comissão por corretor/imobiliária e gere lotes",
            "Acompanhe contratos bancários e cartório na fila de Repasses",
            "Controle receitas, despesas e fluxo de caixa 30/60/90 dias",
          ],
          dicaPro: "As comissões pagas também aparecem automaticamente nos relatórios gerenciais.",
          rota: `${base}/comissoes`,
          modulo: "comissoes",
          icone: "wallet",
        },
        {
          id: "gestor-metas",
          categoria: "Equipe",
          titulo: "Metas, Gamificação e Agenda",
          subtitulo: "Engaje corretores e squads com ranking ao vivo",
          descricao:
            "Defina metas de VGV e pastas individuais ou por squad, acompanhe o pódio mensal e organize visitas e compromissos na agenda semanal.",
          oqueFazer: [
            "Cadastre a meta mensal da empresa e metas individuais de pastas",
            "Acompanhe medalhas, pódio e desempenho de cada squad",
            "Use a Agenda para distribuir visitas e retornos sem perder prazos",
          ],
          dicaPro: "No menu Configurações → Usuários você cadastra corretores, imobiliárias e permissões.",
          rota: `${base}/metas`,
          modulo: "metas",
          icone: "trophy",
        },
        {
          id: "gestor-configuracoes",
          categoria: "Configuração & Escala",
          titulo: "Onboarding, White-Label e Backup",
          subtitulo: "Personalize módulos, domínio próprio, WhatsApp e dados",
          descricao:
            "Em poucos minutos você aplica presets de módulos conforme o perfil da empresa, configura seu site e domínio próprio, liga automações de WhatsApp e baixa o backup completo em .ZIP.",
          oqueFazer: [
            "Use o Onboarding Expresso para definir marca e preset de módulos",
            "Configure domínio próprio, Pixel Meta e GA4 em Identidade Visual",
            "Ative boas-vindas, aviso ao corretor e aniversário em Integrações",
            "Baixe seu Backup Completo (.ZIP) ou indique imobiliárias em Plano/Indicações",
          ],
          dicaPro: "Desative módulos que sua equipe não usa em Configurações → Módulos para deixar o sistema mais enxuto.",
          rota: `${base}/onboarding-expresso`,
          icone: "settings",
        },
        passoAtalhosTopo("gestor-topo"),
      ];

    case "CORRETOR":
      return [
        {
          id: "corretor-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Painel do Corretor",
          subtitulo: "Tudo o que você precisa para vender mais todos os dias",
          descricao:
            "Este painel mostra apenas os seus leads, suas pastas de crédito, sua agenda e suas comissões — rápido, direto e pensado para uso no computador ou no celular.",
          oqueFazer: [
            "Use o botão Online/Offline no topo para controlar sua entrada na roleta de leads",
            "Siga os passos para conhecer cada tela ou clique em 'Abrir esta tela no modo guiado'",
          ],
          dicaPro: "Clique no botão Tour na barra superior sempre que quiser rever qualquer instrução.",
          icone: "sparkles",
        },
        {
          id: "corretor-inicio",
          categoria: "Rotina Diária",
          titulo: "Resumo do Dia e Fila de Hoje",
          subtitulo: "Priorize quem abriu proposta e quem precisa de retorno",
          descricao:
            "Logo ao entrar você vê compromissos do dia, pastas com pendência, clientes que abriram sua simulação recentemente e a cadência ativa de follow-up (D+1, D+3, D+7, D+15).",
          oqueFazer: [
            "Responda primeiro os clientes que acabaram de visualizar a simulação",
            "Reaqueça leads parados (+48h) pelo atalho do WhatsApp",
            "Acompanhe seus aniversariantes e tarefas atrasadas",
          ],
          dicaPro: "Registrar cada atendimento atualiza o score e impede que o lead vença na roleta.",
          rota: base,
          icone: "home",
        },
        {
          id: "corretor-leads",
          categoria: "Atendimento",
          titulo: "Leads, Kanban e Match Inteligente",
          subtitulo: "Organize seus clientes por etapa e temperatura",
          descricao:
            "Acompanhe seus atendimentos no Kanban em tempo real com etiquetas coloridas, indicador Frio/Morno/Quente e sugestões automáticas de imóveis compatíveis com a renda do cliente.",
          oqueFazer: [
            "Arraste os cards conforme o cliente avança no funil",
            "Use o Power Dialer para fazer ligações em sequência",
            "Abra a ficha do lead para enviar WhatsApp pronto ou link comparativo",
          ],
          dicaPro: "Filtre por etiqueta ou 'Só parados' para não deixar nenhum negócio esfriar.",
          rota: `${base}/leads/kanban`,
          modulo: "leads",
          icone: "kanban",
        },
        {
          id: "corretor-precadastros",
          categoria: "Crédito",
          titulo: "Pastas de Pré-cadastro",
          subtitulo: "Envio rápido de documentação ao correspondente",
          descricao:
            "Suba pastas dos seus clientes, acompanhe a análise de crédito em tempo real, veja documentos recusados ou observações do correspondente e converse pelo chat da pasta.",
          oqueFazer: [
            "Gere o link público para o próprio cliente enviar fotos dos documentos",
            "Fique atento às etiquetas vermelhas de documentos recusados",
            "Use o chat da pasta para alinhar pendências direto com o CCA",
          ],
          dicaPro: "Você recebe notificação no sininho e no celular (Push) assim que o correspondente responder.",
          rota: `${base}/pre-cadastros/kanban`,
          modulo: "precadastros",
          icone: "folder",
        },
        {
          id: "corretor-disponibilidade",
          categoria: "Imóveis",
          titulo: "Espelho, Simulador e Avaliador",
          subtitulo: "Consulte unidades disponíveis e simule parcelas na hora",
          descricao:
            "Confira unidades livres nos empreendimentos, tabelas de preço atualizadas, imóveis avulsos, simulador de financiamento (MCMV/FGTS) e avaliador de imóveis em PDF.",
          oqueFazer: [
            "Filtre unidades disponíveis para oferecer durante a conversa",
            "Envie simulações com link rastreável para saber quando o cliente abriu",
            "Gere laudos rápidos no Avaliador PDF para captações",
          ],
          dicaPro: "No menu Disponibilidade também ficam o Quadro de Chaves e a Academia de Treinamentos.",
          rota: `${base}/disponibilidade`,
          modulo: "disponibilidade",
          icone: "building",
        },
        {
          id: "corretor-desempenho",
          categoria: "Resultados",
          titulo: "Meu Desempenho e Comissões",
          subtitulo: "Acompanhe suas metas, reservas e recebimentos",
          descricao:
            "Consulte sua taxa de conversão, evolução mensal, status das reservas e previsão das suas comissões e repasses em um só lugar.",
          oqueFazer: [
            "Confira quanto falta para bater sua meta mensal de pastas e VGV",
            "Acompanhe o andamento das suas comissões no menu Financeiro",
            "Use o menu Reservas para consultar propostas em andamento",
          ],
          dicaPro: "As medalhas e o pódio atualizam automaticamente conforme suas vendas avançam.",
          rota: `${base}/dashboards`,
          modulo: "dashboards",
          icone: "chart",
        },
        {
          id: "corretor-agenda",
          categoria: "Organização",
          titulo: "Agenda e Cartão Digital (Bio / NFC)",
          subtitulo: "Não perca visitas e capte leads com seu link pessoal",
          descricao:
            "Organize visitas, ligações e retornos na grade diária/semanal e divulgue seu Cartão Digital personalizado com QR Code para receber leads direto no seu Kanban.",
          oqueFazer: [
            "Agende retornos logo após cada conversa com o cliente",
            "Abra 'Meu Cartão Digital' no menu do seu avatar para editar sua bio e QR Code",
          ],
          dicaPro: "Qualquer cliente que preencher seu cartão digital cai automaticamente para você.",
          rota: `${base}/agenda`,
          modulo: "agenda",
          icone: "calendar",
        },
        passoAtalhosTopo("corretor-topo"),
      ];

    case "COORDENADOR":
      return [
        {
          id: "coord-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Painel do Coordenador",
          subtitulo: "Gestão operacional da equipe, metas e atendimento",
          descricao:
            "Acompanhe o desempenho dos corretores em tempo real, distribua e transfira leads, monitore pastas de crédito e acompanhe o avanço até o fechamento.",
          oqueFazer: [
            "Percorra os passos para conhecer suas ferramentas principais",
            "Clique em 'Abrir esta tela no modo guiado' para testar na prática",
          ],
          dicaPro: "O botão Tour fica sempre disponível na barra superior.",
          icone: "sparkles",
        },
        {
          id: "coord-inicio",
          categoria: "Dia a Dia",
          titulo: "Início e Resumo da Equipe",
          subtitulo: "Compromissos, pastas pendentes e leads esfriando",
          descricao:
            "Visão rápida do dia da operação: leads aguardando retorno (+48h), reservas pendentes, ranking de corretores e tarefas da equipe.",
          oqueFazer: [
            "Identifique leads esfriando e apoie os corretores nos retornos",
            "Acompanhe o ranking diário de leads, visitas e vendas",
          ],
          dicaPro: "Use os contadores no topo para abrir a fila filtrada em 1 clique.",
          rota: base,
          icone: "home",
        },
        {
          id: "coord-dashboards",
          categoria: "Indicadores",
          titulo: "Dashboards Comerciais",
          subtitulo: "Acompanhamento de funil, VGV e conversão",
          descricao:
            "Monitore o volume em negociação, conversão por etapa e evolução da equipe para orientar reuniões e metas semanais.",
          oqueFazer: [
            "Filtre indicadores por período e avalie gargalos de atendimento",
            "Compare metas previstas x realizadas da equipe",
          ],
          dicaPro: "Personalize a ordem dos cards conforme suas prioridades de gestão.",
          rota: `${base}/dashboards`,
          modulo: "dashboards",
          icone: "chart",
        },
        {
          id: "coord-leads",
          categoria: "Vendas",
          titulo: "Leads e Kanban da Equipe",
          subtitulo: "Acompanhamento ao vivo e transferência de atendimento",
          descricao:
            "Visualize todos os leads no escopo da sua coordenação, filtre por corretor ou etiqueta e transfira atendimentos quando necessário.",
          oqueFazer: [
            "Filtre por corretor, mês, empreendimento ou cards parados (>24h)",
            "Transfira leads e pastas vinculadas para outro corretor em 1 clique",
          ],
          dicaPro: "O Kanban atualiza automaticamente sem precisar recarregar a página.",
          rota: `${base}/leads/kanban`,
          modulo: "leads",
          icone: "kanban",
        },
        {
          id: "coord-precadastros",
          categoria: "Crédito",
          titulo: "Pré-cadastros e Reservas",
          subtitulo: "Destrave pendências de documentação e aprovação",
          descricao:
            "Acompanhe as pastas enviadas ao correspondente bancário e o status das reservas para acelerar aprovações e vendas.",
          oqueFazer: [
            "Fique de olho em pastas com documentos recusados ou pendências",
            "Use o chat rápido dentro do card para alinhar com corretor e CCA",
          ],
          dicaPro: "Você pode exportar listas de leads e pré-cadastros para Excel.",
          rota: `${base}/pre-cadastros/kanban`,
          modulo: "precadastros",
          icone: "folder",
        },
        {
          id: "coord-equipe",
          categoria: "Equipe",
          titulo: "Equipe e Metas",
          subtitulo: "Acompanhamento individual de produtividade",
          descricao:
            "Consulte os membros ativos da equipe, acompanhe metas de VGV/pastas e monitore o engajamento no pódio comercial.",
          oqueFazer: [
            "Confira metas individuais e coletivas no menu Metas",
            "Acompanhe comissões e repasses pelo menu Financeiro",
          ],
          dicaPro: "Use a Agenda para revisar visitas agendadas pelos corretores.",
          rota: `${base}/equipe`,
          icone: "users",
        },
        passoAtalhosTopo("coord-topo"),
      ];

    case "IMOBILIARIA":
      return [
        {
          id: "imob-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Painel da Imobiliária",
          subtitulo: "Gerencie apenas os dados e corretores da sua equipe",
          descricao:
            "Seu painel isola automaticamente leads, pastas de crédito, reservas, comissões e permissões da sua imobiliária parceira.",
          oqueFazer: [
            "Use o tour para conhecer cada tela do seu dia a dia",
            "Clique em 'Abrir esta tela no modo guiado' para navegar na prática",
          ],
          dicaPro: "Reabra este tour sempre que precisar pelo botão Tour no topo.",
          icone: "sparkles",
        },
        {
          id: "imob-inicio",
          categoria: "Dia a Dia",
          titulo: "Início e Resumo da Imobiliária",
          subtitulo: "Visão consolidada do seu time comercial",
          descricao:
            "Confira o Resumo do Dia, contadores de leads, radar de contatos parados, ranking dos seus corretores e agenda de hoje.",
          oqueFazer: [
            "Acompanhe leads sem retorno e cobre retornos rápidos",
            "Confira reservas pendentes e últimos atendimentos da equipe",
          ],
          dicaPro: "Clique em qualquer corretor no ranking para filtrar os leads dele.",
          rota: base,
          icone: "home",
        },
        {
          id: "imob-dashboards",
          categoria: "Indicadores",
          titulo: "Dashboards da Equipe",
          subtitulo: "Resultados e funil de vendas da sua imobiliária",
          descricao:
            "Visualize conversão, VGV em negociação e evolução mensal exclusivamente dos corretores vinculados à sua imobiliária.",
          oqueFazer: [
            "Acompanhe metas e gargalos de etapa em tempo real",
            "Use os números para orientar reuniões de alinhamento",
          ],
          dicaPro: "Os gráficos se atualizam automaticamente conforme os atendimentos avançam.",
          rota: `${base}/dashboards`,
          modulo: "dashboards",
          icone: "chart",
        },
        {
          id: "imob-leads",
          categoria: "Vendas",
          titulo: "Leads e Kanban da Equipe",
          subtitulo: "Distribuição, etiquetas e acompanhamento ao vivo",
          descricao:
            "Acompanhe o funil de atendimento da sua equipe, filtre por corretor, mês ou etiqueta colorida e transfira leads entre seus corretores.",
          oqueFazer: [
            "Arraste cards entre colunas para atualizar a etapa",
            "Cadastre novos leads escolhendo diretamente o corretor responsável",
          ],
          dicaPro: "Use o filtro de parados (>24h) para priorizar leads em risco.",
          rota: `${base}/leads/kanban`,
          modulo: "leads",
          icone: "kanban",
        },
        {
          id: "imob-precadastros",
          categoria: "Crédito",
          titulo: "Pré-cadastros e Reservas",
          subtitulo: "Acompanhe crédito bancário e propostas da equipe",
          descricao:
            "Monitore pastas enviadas ao correspondente, documentos pendentes e reservas de unidades feitas pelos seus corretores.",
          oqueFazer: [
            "Abra o chat direto no card para destravar pendências com o CCA",
            "Consulte o Espelho de Vendas antes de solicitar uma nova reserva",
          ],
          dicaPro: "Todas as movimentações do correspondente notificam você e o corretor.",
          rota: `${base}/pre-cadastros/kanban`,
          modulo: "precadastros",
          icone: "folder",
        },
        {
          id: "imob-equipe",
          categoria: "Gestão",
          titulo: "Equipe, Permissões e Financeiro",
          subtitulo: "Administre seus corretores e acompanhe comissões",
          descricao:
            "Gerencie usuários e grupos de permissão da sua imobiliária e consulte comissões, repasses e locações no menu Financeiro.",
          oqueFazer: [
            "Mantenha apenas corretores ativos no cadastro da equipe",
            "Defina permissões granulares em Grupos e permissões",
          ],
          dicaPro: "As alterações de permissão valem imediatamente para a equipe.",
          rota: `${base}/equipe`,
          icone: "users",
        },
        passoAtalhosTopo("imob-topo"),
      ];

    case "CORRESPONDENTE":
      return [
        {
          id: "cca-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Painel do Correspondente (CCA)",
          subtitulo: "Fila unificada de análise de crédito e repasses",
          descricao:
            "Acompanhe em tempo real todas as pastas enviadas pelas equipes comerciais, avalie documentos, registre pareceres e conduza o repasse bancário.",
          oqueFazer: [
            "Percorra o tour para conhecer o fluxo completo do CCA",
            "Clique em 'Abrir esta tela no modo guiado' para ver as filas reais",
          ],
          dicaPro: "Você pode rever este guia quando quiser no botão Tour no topo.",
          icone: "sparkles",
        },
        {
          id: "cca-inicio",
          categoria: "Dia a Dia",
          titulo: "Início do CCA",
          subtitulo: "Visão rápida da fila de crédito e pendências",
          descricao:
            "Resumo das pastas aguardando análise, documentos novos enviados pelos corretores ou clientes e repasses em andamento.",
          oqueFazer: [
            "Priorize pastas recém-subidas ou com documentos reenviados",
            "Acompanhe alertas de novas mensagens no sininho",
          ],
          dicaPro: "Use a lupa (Ctrl+K) para achar qualquer cliente por nome ou CPF.",
          rota: base,
          icone: "home",
        },
        {
          id: "cca-precadastros",
          categoria: "Análise de Crédito",
          titulo: "Pré-cadastros (Kanban e Documentos)",
          subtitulo: "Avaliação, parecer, pendências e chat direto",
          descricao:
            "Arraste as pastas entre as etapas do seu Kanban (atualizado em tempo real), aprove ou recuse documentos, registre observações de pendência e dê o parecer de crédito.",
          oqueFazer: [
            "Clique na pasta para conferir, aprovar ou recusar documentos",
            "Registre o que está faltando no campo de observações da documentação",
            "Mova pastas para QV, Aprovada, Condicionada, Reprovada ou Cancelamento",
            "Baixe todos os arquivos da pasta em 1 clique (.ZIP)",
          ],
          dicaPro: "Somente o Correspondente, Gestor ou Super-Admin movem clientes de QV e etapas finais.",
          rota: `${base}/pre-cadastros/kanban`,
          modulo: "precadastros",
          icone: "folder",
        },
        {
          id: "cca-repasses",
          categoria: "Repasse",
          titulo: "Repasses Bancários",
          subtitulo: "Acompanhamento até registro em cartório e pagamento",
          descricao:
            "Kanban compartilhado com o Gestor para controlar assinatura de contrato bancário, certidões, registro em cartório e liquidação.",
          oqueFazer: [
            "Arraste os cards conforme cada fase do banco avança",
            "Use o chat interno do repasse para avisar a equipe comercial",
          ],
          dicaPro: "Mudanças de etapa notificam automaticamente o gestor e o corretor.",
          rota: `${base}/repasses/kanban`,
          modulo: "repasses",
          icone: "kanban",
        },
        {
          id: "cca-equipe",
          categoria: "Apoio",
          titulo: "Equipe, Permissões e Simulador",
          subtitulo: "Organize analistas do CCA e faça simulações rápidas",
          descricao:
            "Cadastre sua própria equipe de analistas, configure grupos de permissão e utilize o Simulador Bancário integrado quando precisar conferir valores.",
          oqueFazer: [
            "Adicione analistas para dividir a fila de análise de crédito",
            "Ajuste o que cada membro pode fazer em Grupos e permissões",
          ],
          dicaPro: "Use a calculadora rápida na barra superior para contas imediatas.",
          rota: `${base}/equipe`,
          icone: "users",
        },
        passoAtalhosTopo("cca-topo"),
      ];

    case "CONSORCIO":
      return [
        {
          id: "cons-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Painel de Consórcio",
          subtitulo: "Área exclusiva para simulações, propostas e cotas",
          descricao:
            "Tudo relacionado a consórcio fica concentrado aqui: Simulador Pro (Embracon e Volkswagen), apresentações interativas para clientes, grupos, lances, cotas e comissões.",
          oqueFazer: [
            "Siga o tour para conhecer cada módulo exclusivo de consórcio",
            "Use 'Abrir esta tela no modo guiado' para testar o fluxo na hora",
          ],
          dicaPro: "Este painel é liberado apenas para usuários com o perfil Consórcio habilitado.",
          icone: "sparkles",
        },
        {
          id: "cons-dashboard",
          categoria: "Indicadores",
          titulo: "Dashboard de Consórcio",
          subtitulo: "Volume simulado, vendas, taxas e desempenho",
          descricao:
            "Acompanhe propostas abertas pelos clientes, cartas vendidas, conversão, comissões previstas e alertas de assembleias próximas.",
          oqueFazer: [
            "Confira quais propostas foram visualizadas recentemente",
            "Acompanhe metas de venda de cotas e comissões a receber",
          ],
          dicaPro: "Use o botão 'Alerta de Assembleias' quando precisar avisar clientes em lote.",
          rota: `${base}/dashboard`,
          modulo: "dashboards",
          icone: "chart",
        },
        {
          id: "cons-simulador",
          categoria: "Propostas",
          titulo: "Simulador Pro (3 Modos)",
          subtitulo: "Novo Consórcio, Contemplada e Estruturada",
          descricao:
            "Monte propostas completas (Embracon para imóveis, Volkswagen para veículos e demais administradoras) com comparativo contra financiamento, oferta tripla, cores e slides extras.",
          oqueFazer: [
            "Escolha a administradora ou carregue um grupo salvo em 1 clique",
            "Personalize cor, textos, KPIs e slides extras da apresentação",
            "Clique em 'Salvar como modelo padrão' para já abrir assim nas próximas simulações",
          ],
          dicaPro: "Cada simulação gera um link público com rastreio de abertura e tempo por slide.",
          rota: `${base}/simulador`,
          modulo: "simulador",
          icone: "calculator",
        },
        {
          id: "cons-simulacoes",
          categoria: "Acompanhamento",
          titulo: "Minhas Simulações e Apresentação",
          subtitulo: "Link interativo, modo tela cheia e alerta de interesse",
          descricao:
            "Veja todas as propostas salvas, quantas vezes o cliente abriu, quanto tempo passou em cada slide e quando ele clicou em 'Tenho interesse'.",
          oqueFazer: [
            "Copie o link ou envie direto no WhatsApp do cliente",
            "Use o modo apresentação ao vivo (tecla F para tela cheia) em reuniões",
            "Duplique ou marque a proposta como Vendida ao fechar",
          ],
          dicaPro: "Quando o cliente escolhe outra opção no 'Tenho interesse', a simulação atualiza e você recebe alerta.",
          rota: `${base}/simulacoes`,
          modulo: "consorcios",
          icone: "folder",
        },
        {
          id: "cons-grupos",
          categoria: "Operação",
          titulo: "Administradoras, Grupos e Cartas",
          subtitulo: "Histórico de lances e vitrine pública de contempladas",
          descricao:
            "Cadastre grupos e parâmetros reutilizáveis no simulador, registre o histórico de lances vencedores e publique cartas contempladas na vitrine.",
          oqueFazer: [
            "Mantenha os grupos atualizados para acelerar novas simulações",
            "Registre lances de cada assembleia para orientar estratégias",
            "Publique cartas contempladas disponíveis para venda rápida",
          ],
          dicaPro: "Use o botão de lembrete de assembleia no WhatsApp para engajar seus clientes.",
          rota: `${base}/grupos`,
          modulo: "consorcios",
          icone: "building",
        },
        {
          id: "cons-kanban",
          categoria: "Carteira",
          titulo: "Cotas, Kanban e Comissões",
          subtitulo: "Do fechamento ao pós-venda e faturamento",
          descricao:
            "Acompanhe o andamento das cotas no Kanban, controle parcelas pagas, contemplação e faturamento do bem, e gerencie suas comissões e estornos.",
          oqueFazer: [
            "Arraste cotas conforme evoluem de simulação até contemplada/faturada",
            "Registre lances ofertados e dados do bem adquirido no pós-venda",
            "Confira recebimentos da administradora no menu Comissões",
          ],
          dicaPro: "Todo o acompanhamento de carteira fica separado dos imóveis tradicionais.",
          rota: `${base}/kanban`,
          modulo: "consorcios",
          icone: "kanban",
        },
        {
          id: "cons-leads",
          categoria: "Clientes",
          titulo: "Leads de Consórcio e Agenda",
          subtitulo: "Carteira dedicada e lembretes de retorno",
          descricao:
            "Cadastre e acompanhe seus leads (sem precisar vincular empreendimento imobiliário) e organize retornos e reuniões na Agenda.",
          oqueFazer: [
            "Organize contatos no Kanban de leads com etiquetas coloridas",
            "Agende acompanhamentos de assembleia e ligações na Agenda",
          ],
          dicaPro: "Conecte cada simulação ao lead correspondente para manter o histórico unificado.",
          rota: `${base}/leads/kanban`,
          modulo: "leads",
          icone: "calendar",
        },
        passoAtalhosTopo("cons-topo"),
      ];

    case "PDV":
      return [
        {
          id: "pdv-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Ponto de Venda (PDV)",
          subtitulo: "Recepção ágil do estande e fila justa de atendimento",
          descricao:
            "Ferramenta simples e rápida para registrar visitantes do plantão, controlar quem está presente e distribuir atendimentos pela vez.",
          oqueFazer: [
            "Percorra os passos rápidos para começar o plantão",
            "Use 'Abrir esta tela no modo guiado' para ver a tela real",
          ],
          dicaPro: "Clique no botão Tour no topo sempre que trocar o recepcionista.",
          icone: "sparkles",
        },
        {
          id: "pdv-inicio",
          categoria: "Plantão",
          titulo: "Início do PDV",
          subtitulo: "Resumo rápido do movimento do estande",
          descricao: "Consulte os atalhos principais para iniciar o atendimento de visitantes e checar a fila.",
          oqueFazer: ["Acompanhe a operação do dia e acesse Recepção ou Corretor da Vez"],
          dicaPro: "Ideal para uso em tablet ou computador da recepção.",
          rota: base,
          icone: "home",
        },
        {
          id: "pdv-recepcao",
          categoria: "Atendimento",
          titulo: "Recepção do Estande",
          subtitulo: "Cadastro rápido de visitante com encaminhamento imediato",
          descricao:
            "Cadastre nome, telefone e interesse do visitante e encaminhe automaticamente para o próximo corretor da fila com notificação instantânea.",
          oqueFazer: [
            "Registre todo visitante assim que chegar ao decorado/estande",
            "Confira se o corretor correto recebeu o atendimento",
          ],
          dicaPro: "O cadastro no PDV já cria o lead no CRM sem duplicar trabalho.",
          rota: `${base}/recepcao`,
          modulo: "plantao",
          icone: "users",
        },
        {
          id: "pdv-fila",
          categoria: "Fila",
          titulo: "Corretor da Vez",
          subtitulo: "Check-in, pausas e rotação justa da equipe",
          descricao:
            "Controle quem está disponível no plantão, quem está em atendimento ou em pausa, garantindo uma distribuição transparente e justa.",
          oqueFazer: [
            "Faça o check-in dos corretores no início do turno",
            "Pause ou encerre o plantão de quem sair do estande",
          ],
          dicaPro: "A ordem da fila fica registrada para auditoria do gestor.",
          rota: `${base}/corretor-da-vez`,
          modulo: "plantao",
          icone: "trophy",
        },
        {
          id: "pdv-espelho",
          categoria: "Consulta",
          titulo: "Espelho de Vendas",
          subtitulo: "Consulta rápida de disponibilidade",
          descricao:
            "Verifique rapidamente quais unidades estão disponíveis para informar o cliente logo na recepção.",
          oqueFazer: ["Consulte blocos, andares e status de cada unidade em tempo real"],
          dicaPro: "Unidades reservadas ou vendidas aparecem sinalizadas na hora.",
          rota: `${base}/disponibilidade`,
          modulo: "disponibilidade",
          icone: "building",
        },
        passoAtalhosTopo("pdv-topo"),
      ];

    case "CLIENTE":
      return [
        {
          id: "cli-boas-vindas",
          categoria: "Boas-vindas",
          titulo: "Bem-vindo ao Portal do Cliente",
          subtitulo: "Acompanhe seu imóvel, boletos e obra em um só lugar",
          descricao:
            "Este portal foi feito para você consultar todas as informações da sua compra com transparência, pelo celular ou computador.",
          oqueFazer: [
            "Avance pelos passos para ver onde fica cada serviço",
            "Use o botão Tour no topo sempre que quiser rever",
          ],
          dicaPro: "Seus dados ficam protegidos e visíveis apenas para você.",
          icone: "sparkles",
        },
        {
          id: "cli-inicio",
          categoria: "Resumo",
          titulo: "Início do Portal",
          subtitulo: "Atalhos rápidos para suas informações principais",
          descricao:
            "Veja rapidamente o resumo da sua compra, próximos vencimentos e andamento da obra assim que entrar.",
          oqueFazer: ["Use os cartões de atalho para acessar cada área em 1 clique"],
          dicaPro: "Adicione este portal à tela inicial do celular para acessar como aplicativo.",
          rota: base,
          icone: "home",
        },
        {
          id: "cli-unidades",
          categoria: "Imóvel",
          titulo: "Minhas Unidades",
          subtitulo: "Detalhes da unidade adquirida e documentos",
          descricao:
            "Consulte informações do empreendimento, unidade, contrato e status da sua aquisição.",
          oqueFazer: ["Verifique os dados da sua compra sempre que precisar"],
          dicaPro: "Em caso de dúvida contratual, entre em contato com o atendimento.",
          rota: `${base}/unidades`,
          icone: "building",
        },
        {
          id: "cli-financeiro",
          categoria: "Pagamentos",
          titulo: "Financeiro e 2ª Via de Boletos",
          subtitulo: "Acompanhe parcelas pagas, abertas e vencimentos",
          descricao:
            "Consulte seu histórico financeiro e baixe a segunda via de boletos sem precisar solicitar por e-mail.",
          oqueFazer: ["Verifique datas de vencimento e baixe boletos em aberto"],
          dicaPro: "Pagamentos compensados aparecem atualizados aqui automaticamente.",
          rota: `${base}/financeiro`,
          modulo: "financeiro",
          icone: "wallet",
        },
        {
          id: "cli-obra",
          categoria: "Obra",
          titulo: "Evolução da Obra",
          subtitulo: "Acompanhe o percentual concluído por etapa",
          descricao:
            "Veja o progresso atualizado da construção, da fundação até a entrega das chaves.",
          oqueFazer: ["Acompanhe periodicamente o avanço das etapas"],
          dicaPro: "As atualizações são publicadas diretamente pela equipe responsável.",
          rota: `${base}/obra`,
          icone: "chart",
        },
        {
          id: "cli-chamados",
          categoria: "Pós-venda",
          titulo: "Chamados e Assistência Técnica",
          subtitulo: "Abra solicitações e acompanhe vistorias",
          descricao:
            "Precisou de suporte ou vistoria? Abra um chamado com protocolo e acompanhe cada etapa até a conclusão.",
          oqueFazer: ["Registre o chamado descrevendo o ocorrido e consulte o protocolo"],
          dicaPro: "Você pode acompanhar todo o andamento sem precisar ligar.",
          rota: `${base}/chamados`,
          modulo: "pos_venda",
          icone: "shield",
        },
      ];
  }
}

/** Retorna os passos do Tour Guiado filtrados pelo perfil ativo e pelos módulos habilitados. */
export function obterPassosTour(perfil: Perfil, modulosDesativados: readonly string[] = []): PassoTour[] {
  const off = new Set(modulosDesativados);
  return montarPassosPorPerfil(perfil).filter((p) => !p.modulo || !off.has(p.modulo));
}
