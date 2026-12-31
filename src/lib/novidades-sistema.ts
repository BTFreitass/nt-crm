export type TipoMudanca = "acrescentado" | "modificado" | "corrigido";

export type ItemNovidade = {
  tipo: TipoMudanca;
  texto: string;
};

export type AtualizacaoSistema = {
  id: string;
  data: string;
  titulo: string;
  resumo: string;
  itens: ItemNovidade[];
};

/**
 * Histórico completo de atualizações do NT CRM exibido no botão de novidades da barra superior.
 * Sempre que uma nova entrega subir para produção, adicione um novo item no TOPO desta lista
 * (com um `id` único) para acender automaticamente o aviso de novidade para todos os usuários.
 */
export const ATUALIZACOES_SISTEMA: AtualizacaoSistema[] = [
  {
    id: "2026-12-31-agenda-google-reunioes-anticolisao",
    data: "31/12/2026",
    titulo: "Nova Agenda estilo Google Calendar com bloqueio de conflito para Gestor e Coordenador",
    resumo: "Calendário interativo completo com grade horária (Dia, Semana, Mês e Lista), mini calendário lateral, seleção de Gestor ou Coordenador participante e bloqueio automático contra sobreposição de horários.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Agenda interativa estilo Google Calendar disponível em todos os painéis operacionais: Gestor, Coordenador, Corretor, Imobiliária, Consórcio, Ponto de Venda (PDV) e Correspondente.",
      },
      {
        tipo: "acrescentado",
        texto: "Agendamento de Reuniões com participação do Gestor ou Coordenador: escolha quem da liderança vai participar, duração (30 min a 3h), cliente/lead, local ou link e cor do evento — com notificação automática ao participante.",
      },
      {
        tipo: "acrescentado",
        texto: "Bloqueio inteligente contra choque de horários (anti-colisão): o sistema impede marcar duas reuniões no mesmo horário para o mesmo Gestor ou Coordenador, mostra horários já ocupados na grade (sem expor clientes de outros corretores) e sugere o próximo horário livre em 1 clique.",
      },
      {
        tipo: "modificado",
        texto: "Grade horária interativa: clique direto em qualquer horário livre (07h às 21h) para abrir o agendamento já preenchido, visualize a linha do horário atual e filtre a agenda por Gestor, Coordenador ou tipo de compromisso.",
      },
    ],
  },
  {
    id: "2026-12-31-pacote-estabilidade-calculos-seguranca-desempenho",
    data: "31/12/2026",
    titulo: "Pacote Completo de Estabilidade, Cálculos, Segurança, LGPD e Desempenho",
    resumo: "Atualização geral em 10 etapas: motor unificado de Consórcio Pro e MCMV, Kanban com carregamento sob demanda e tempo parado real, chat paginado mais recente primeiro, blindagem de segurança e LGPD, links públicos com validade, ganhos de performance e estabilidade na cobrança Asaas.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Kanban e rotina diária: botão 'Carregar mais' com contador ('Mostrando X de N') e busca direta na base nos quadros, proteção contra queda de conexão nas ações de tela e confirmação padronizada em todas as exclusões sensíveis.",
      },
      {
        tipo: "acrescentado",
        texto: "Privacidade, LGPD e links públicos: validade padrão de 30 dias e revogação nos links públicos de proposta, documentos e assinatura, anonimização completa de pessoa em todas as tabelas do sistema e expurgo automático de logs antigos com mascaramento de CPF.",
      },
      {
        tipo: "acrescentado",
        texto: "Simuladores e transparência: plano de entrada salvo e reaberto corretamente no simulador MCMV, avisos legais claros nas simulações de Consórcio e financiamento, e captura dedicada do 'Tenho interesse' na proposta pública de Consórcio.",
      },
      {
        tipo: "modificado",
        texto: "Desempenho e consultas ao banco: novos índices de performance, dashboards executivos e lista de empreendimentos até 6x mais rápidos, polling otimizado nas notificações/chat/Kanban e importação/atualização de preços em lotes.",
      },
      {
        tipo: "modificado",
        texto: "Segurança de acesso e publicação: sessão invalidada apenas no servidor, senhas individuais aleatórias com bloqueio de senhas fracas, chave dedicada de criptografia de segredos, isolamento reforçado de locação/reservas/metas e deploy seguro na Vercel com CI automatizado.",
      },
      {
        tipo: "modificado",
        texto: "Experiência no dia a dia: chat interno carregando mensagens mais recentes primeiro sem misturar conversas, envio de templates WhatsApp limpo com fallback para pop-up, consulta de CEP sem apagar campos já preenchidos, abas de formulário preservadas e assinatura mobile aprimorada.",
      },
      {
        tipo: "corrigido",
        texto: "Cálculos financeiros, Consórcio e MCMV: leitura unificada de valores monetários e percentuais no padrão brasileiro, motor único de Consórcio Pro entre simulador/público/PDF (sem lance embutido no sorteio e corrigido 'Sem INCC' em contemplados) e fim do degrau de subsídio MCMV entre R$ 3.200 e R$ 3.201.",
      },
      {
        tipo: "corrigido",
        texto: "Kanban, datas e operações concorrentes: 'dias parado' calculado pela última mudança de etapa, validade de aprovação Caixa pela data real no histórico, filtro de Empreendimento nos quadros, bloqueio de duplicidade/concorrência em reservas, webhooks, distrato e pagamentos em lote.",
      },
      {
        tipo: "corrigido",
        texto: "Cobrança Asaas e integridade: webhook idempotente sem duplicar créditos ou rebaixar faturas já pagas, respeito à carência de 7 dias, cancelamento automático de fatura anterior em troca de plano e remoção de telas/promessas sem implementação no Portal e Integrações.",
      },
    ],
  },
  {
    id: "2026-12-31-kanban-ordenacao-filtros-chegada",
    data: "31/12/2026",
    titulo: "Novos filtros e ordenação em todos os quadros Kanban",
    resumo: "Agora você pode ordenar cards por ordem de chegada (mais antigos), mais recentes, última movimentação, tempo parado, valor ou nome (A→Z), além de filtrar por período de chegada, alertas e busca rápida instantânea.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Ordenação nos quadros Kanban (Leads, Pré-cadastros, Reservas, Repasses, Comissões e Consórcios): escolha entre Mais recentes, Ordem de chegada (mais antigos), Última movimentação, Mais tempo parado, Maior/Menor valor e Ordem alfabética, com preferência salva automaticamente.",
      },
      {
        tipo: "acrescentado",
        texto: "Filtros rápidos no Kanban: busca instantânea sem recarregar a tela, filtro por período de chegada (Hoje, 7d, 30d, +30d) e filtro por alertas (SLA vencido, parados +24h/+48h ou com documento recusado).",
      },
    ],
  },
  {
    id: "2026-12-31-auditoria-fechamento-100pct-ux-e2e",
    data: "31/12/2026",
    titulo: "Auditoria 100% Concluída: White-Label Público, Modais, Cadastro Rápido e E2E",
    resumo: "Fechamento final de todos os 99 itens da auditoria: formulário rápido de lead na UI, cabeçalho white-label unificado nas páginas públicas, menu 'Mais' no topo, eliminação total de confirm()/prompt() nativos e 14/14 testes Playwright E2E verdes.",
    itens: [
      {
        tipo: "modificado",
        texto: "Cadastro rápido e UX (VIS-01, VIS-03, VIS-16, VIS-17, VIS-24, VIS-32): FormLead exibe apenas os dados essenciais no modo novo com seção completa recolhível; botão 'Mais' no topo preserva todas as ferramentas em telas menores; filtros do Kanban recolhíveis; removidos jargões técnicos e alertas duplicados.",
      },
      {
        tipo: "acrescentado",
        texto: "White-Label público e diálogos nativos eliminados (VIS-08, VIS-09, VIS-33): novo cabeçalho MarcaEmpresaPublica com logo e cor da imobiliária na Vitrine, Anuncie, Envio de Documentos, Assinatura e Proposta; todos os confirm()/prompt() do navegador substituídos por modais padronizados (DialogoConfirmacao).",
      },
      {
        tipo: "corrigido",
        texto: "Workflow, fuso horário e permissões (FUN-03, FUN-10, FUN-13, FUN-15): EditorWorkflow agora suporta todos os 5 processos ativos com switch de 'Bloquear Corretor'; fuso de Brasília unificado em cadência, PDV, boletos e exportações; exigirPermissaoGrupo seguro dentro de transações Prisma.",
      },
    ],
  },
  {
    id: "2026-12-30-auditoria-onda5-limpeza-performance-testes",
    data: "30/12/2026",
    titulo: "Auditoria Onda 5: Limpeza, Performance, Polling Adaptativo e Testes",
    resumo: "Conclusão das 5 ondas da auditoria completa: remoção de arquivos e pacotes não utilizados, polling adaptativo no Kanban, atualização dos textos de ajuda e ampliação da suíte automatizada.",
    itens: [
      {
        tipo: "modificado",
        texto: "Performance e limpeza: removidos 5 componentes sem uso, 4 pacotes npm ociosos (21 sub-dependências) e 5 funções mortas; Kanban em tempo real agora usa backoff adaptativo (10s → 20s → 30s), reduzindo chamadas ao banco em até 70%.",
      },
      {
        tipo: "acrescentado",
        texto: "Qualidade e documentação: ajuda contextual atualizada para refletir cadastro rápido, chat direto 1-para-1, assinatura segura e contraste WCAG; cobertura automatizada ampliada para financiamento, visitas, vitrine e metas.",
      },
    ],
  },
  {
    id: "2026-12-30-auditoria-onda4-sidebar-mobile-ux",
    data: "30/12/2026",
    titulo: "Auditoria Onda 4: Sidebar Recolhível, Mobile, Contraste e Cadastro Rápido",
    resumo: "Menu lateral recolhível no desktop sem estouro de barra superior, contraste WCAG automático para cores white-label, rolagem suave no Kanban mobile, câmera direta no envio de documentos e cadastro rápido de leads.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Navegação e White-Label (VIS-01, VIS-07, VIS-08, VIS-15): nova barra lateral recolhível no desktop, topo limpo sem overflow em telas 1280px–1600px e cálculo automático de contraste (--primary-foreground) aplicado inclusive em modais e popovers.",
      },
      {
        tipo: "modificado",
        texto: "Experiência Mobile (VIS-04, VIS-05, VIS-11, VIS-25, VIS-26): arraste do Kanban isolado na alça para liberar rolagem vertical, botão direto de câmera no envio público de documentos, Central de Mensagens com 1 painel por vez no celular e cabeçalho Super-Admin responsivo.",
      },
      {
        tipo: "modificado",
        texto: "Produtividade e Conversão (VIS-23, VIS-24, VIS-27, VIS-29): cadastro rápido de Lead exige apenas Nome, Telefone, Origem e Empreendimento (mantendo ficha completa obrigatória no Pré-cadastro); avaliação de atendimento inicia sem nota pré-marcada; vitrine de cartas sempre exibe CTA de contato.",
      },
    ],
  },
  {
    id: "2026-12-30-auditoria-onda3-saas-metricas-bugs",
    data: "30/12/2026",
    titulo: "Auditoria Onda 3: Limites SaaS, Permissões, Kanban e Métricas Unificadas",
    resumo: "Ativação real dos limites de plano e grupos de permissão, Kanban sem limite global de 1000 cards, vendas e DRE unificadas no fuso de Brasília, QR Code local e correção de links quebrados.",
    itens: [
      {
        tipo: "corrigido",
        texto: "Monetização SaaS e Permissões (FUN-02, FUN-03, SEG-17, SEG-18): baixa manual de fatura restrita ao Super-Admin, upgrade pago ativado somente após confirmação do pagamento, limites de usuários/leads/obras aplicados e grupos de permissão enforçados no servidor.",
      },
      {
        tipo: "corrigido",
        texto: "Kanban, Métricas e Reservas (FUN-05, FUN-10, FUN-11, FUN-15, FUN-28): quadros Kanban carregam até 100 cards recentes por coluna; DRE e ROI consideram apenas vendas confirmadas no mês atual (America/Sao_Paulo); cancelar reserva recua o lead automaticamente; corretor não altera renda/CPF quando a pasta está bloqueada.",
      },
      {
        tipo: "acrescentado",
        texto: "Confiabilidade e UX (FUN-09, FUN-16..29): página 404 em português, QR Code gerado localmente sem serviço externo, Coordenador habilitado para criar reservas, remoção de links 404 no Correspondente/Consórcio e exclusão completa de empresa no Super-Admin.",
      },
    ],
  },
  {
    id: "2026-12-30-auditoria-onda2-seguranca-lgpd",
    data: "30/12/2026",
    titulo: "Auditoria Onda 2: Escopo, Rate Limit Persistente, Cripto e LGPD",
    resumo: "Blindagem completa contra vazamentos de escopo, rate limit compartilhado em banco, criptografia AES-256-GCM de segredos, validação de CPF/revogação na assinatura eletrônica e conformidade LGPD.",
    itens: [
      {
        tipo: "corrigido",
        texto: "Isolamento de escopo (SEG-06 a SEG-13, SEG-22, SEG-30): ações em massa de leads, simulações, OCR, links de pasta, busca global, termos de visita, gestão de Consórcio Pro e contratos de locação agora respeitam rigorosamente o escopo de cada perfil.",
      },
      {
        tipo: "acrescentado",
        texto: "Segurança de infraestrutura (SEG-10, SEG-14, SEG-21, SEG-23, SEG-29): rate limit persistente no banco (incluindo login direto), IP confiável anti-spoof, criptografia AES-256-GCM para tokens WhatsApp e 2FA, SSRF com validação DNS e checagem de assinatura real (magic bytes) nos uploads.",
      },
      {
        tipo: "acrescentado",
        texto: "Assinatura eletrônica e LGPD (SEG-15, SEG-16, SEG-19, SEG-27, SEG-28): verificação obrigatória de CPF na assinatura, expiração e botão Revogar em links pendentes, proposta por token opaco, anonimização completa de histórico/documentos, log de auditoria em downloads/exportações e banner de consentimento para Meta Pixel/GA4.",
      },
    ],
  },
  {
    id: "2026-12-30-auditoria-onda1-seguranca-integridade",
    data: "30/12/2026",
    titulo: "Auditoria Onda 1: Blindagem de Sessão, Reservas, MCMV e Cadastros",
    resumo: "Primeira rodada de correções críticas da auditoria: proteção da conta Super-Admin, encerramento imediato de sessões antigas, reservas aprovadas imunes ao vencimento automático, faixas MCMV 2026 atualizadas e proteção contra mistura/vazamento de clientes.",
    itens: [
      {
        tipo: "corrigido",
        texto: "Segurança (SEG-02, SEG-03, SEG-04, SEG-09): somente o próprio Super-Admin altera sua conta; sessões antigas são encerradas na hora ao trocar senha, mudar perfil ou sair; exportações exigem senha atualizada e respeitam o escopo da equipe.",
      },
      {
        tipo: "corrigido",
        texto: "Reservas e Leads (FUN-01, FUN-07, FUN-14): vencimento automático agora ignora reservas já aprovadas ou com contrato assinado; reprovar pelo Kanban preserva todos os valores do crédito; leads vencidos transferem pastas e tarefas junto.",
      },
      {
        tipo: "corrigido",
        texto: "Cadastros e Privacidade (FUN-04, FUN-08, SEG-05, FUN-12, FUN-19): data de nascimento/admissão sem recuo de 1 dia na ficha copiada; clientes com mesmo telefone e CPF diferente não são misturados; telefone de outro corretor não vaza ficha; webhooks/CSV/vitrine reaproveitam leads ativos e PDV bloqueia CPF duplicado.",
      },
      {
        tipo: "modificado",
        texto: "Financiamento (FUN-06): tabela unificada do Minha Casa Minha Vida atualizada (Faixas 1 a 4 — rendas até R$ 3.200 / R$ 5.000 / R$ 9.600 / R$ 13.000 e tetos até R$ 275k / R$ 400k / R$ 600k).",
      },
    ],
  },
  {
    id: "2026-12-29-bloqueio-corretor-kanban-qv-restricao",
    data: "29/12/2026",
    titulo: "Proteção de Cards no Kanban (Q.V, Restrição, Reprovado, Condicionado e Aprovado)",
    resumo: "Corretores agora ficam em modo somente visualização para cards nas colunas Q.V, Restrição, Reprovado, Condicionado e Aprovado — sem arrastar, mover, editar dados, anexar/excluir documentos ou alterar etiquetas.",
    itens: [
      {
        tipo: "modificado",
        texto: "Kanban: cards em Q.V, Restrição, Reprovado, Condicionado e Aprovado agora exibem cadeado, desativam o arrastar/soltar e ocultam o menu de movimentação para o perfil Corretor (além de ocultar essas colunas como destino).",
      },
      {
        tipo: "corrigido",
        texto: "Backend (Workflow, Pré-cadastros, Documentos e Etiquetas): bloqueio unificado com detecção exata de 'Q.V' (com ou sem ponto) e 'Restrição', além de Reprovado, Condicionado e Aprovado.",
      },
    ],
  },
  {
    id: "2026-12-29-chat-direto-equipe-e-planilha-consorcio-8-abas",
    data: "29/12/2026",
    titulo: "Chat Direto com Corretores e Auditoria Completa das 8 Tabelas de Consórcio",
    resumo: "Agora você pode conversar diretamente 1-para-1 com qualquer corretor ou membro da equipe pela Central de Mensagens sem abrir ficha de cliente, e todas as 8 abas da planilha de consórcio foram revisadas e alinhadas.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Central de Mensagens: novo Chat Direto privado 1-para-1 com corretores e membros da equipe (texto, áudio, imagens/prints, respostas rápidas e notificação com link direto).",
      },
      {
        tipo: "acrescentado",
        texto: "Consórcio: novo modo de adesão em 1ª e 2ª parcelas (50%/50%, como na tabela Embracon Select) e todos os 8 presets completos da planilha (incluindo Acesso Vantagem e Reposição 3.0).",
      },
      {
        tipo: "corrigido",
        texto: "Calculadora de Consórcio: corrigida a contagem de parcelas amortizadas até a contemplação, o cálculo de Lance Máximo pela fórmula real do grupo ((prazo − 1) / total do grupo) e a proteção de quitação total quando o lance excede o saldo devedor.",
      },
    ],
  },
  {
    id: "2026-12-29-consorcio-parcela-diluida-12",
    data: "29/12/2026",
    titulo: "Parcela com Adesão Diluída em 12 Meses no Consórcio Pro",
    resumo: "O Simulador Pro, o Resumo da Operação da apresentação ao cliente, os comparativos, a Oferta Tripla e o PDF timbrado agora exibem e calculam a adesão diluída da 1ª à 12ª parcela.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Consórcio Pro: novo seletor 'Cobrança da Adesão' (na 1ª parcela cheia, diluída da 1ª à 12ª ou sem adesão) no Simulador Pro.",
      },
      {
        tipo: "acrescentado",
        texto: "Resumo da Operação, Oferta Tripla, Comparativos e PDF timbrado agora exibem a parcela diluída (1ª a 12ª) e o valor das parcelas seguintes sem adesão sempre que houver taxa de adesão.",
      },
      {
        tipo: "corrigido",
        texto: "Motor do Consórcio Pro alinhado 100% às fórmulas da planilha (taxa total incluindo adesão, redutor somente sobre fundo comum + fundo de reserva mantendo taxa adm integral, seguro sobre o total com taxas, total pago Sem/Com INCC sincronizado em todos os quadros, listas, tabelas e gráficos e 1ª parcela reduzida no mês 1).",
      },
      {
        tipo: "corrigido",
        texto: "Apresentação pública: corrigido o mês de contemplação exibido como 'Mês 0' quando o campo é preenchido com 0.",
      },
    ],
  },
  {
    id: "2026-12-27-auditoria-seguranca-abnt",
    data: "27/12/2026",
    titulo: "Blindagem de Segurança, Correções de Bugs e Conformidade ABNT / LGPD",
    resumo: "Corrigimos os 2 IDORs, XSS em PDFs, SSRF, URLs inseguras, CSV injection, link antigo de consórcio e aplicamos melhorias de acessibilidade ABNT NBR 17225, NBR 14653, NBR 14724 e NBR ISO/IEC 27701.",
    itens: [
      {
        tipo: "corrigido",
        texto: "Segurança: checagem rigorosa de escopo em anexos de chat e no download .ZIP de pré-cadastros (incluindo suporte ao perfil Imobiliária), proteção contra XSS nos geradores de PDF, bloqueio anti-SSRF na Evolution API, validação contra links javascript:, rate limit em /anuncie e /assinar e proteção contra CSV Injection.",
      },
      {
        tipo: "corrigido",
        texto: "Isolamento de Consórcio: removido o link antigo /corretor/consorcios da Fila de Hoje do corretor.",
      },
      {
        tipo: "acrescentado",
        texto: "ABNT & LGPD: link 'Pular para o conteúdo principal', notificações acessíveis por teclado, prefers-reduced-motion, margens A4 formais em contratos/estudo de mercado, renomeação do Estudo de Mercado (NBR 14653), canal DPO em /privacidade e ação 'Anonimizar (LGPD)' na ficha do lead.",
      },
    ],
  },
  {
    id: "2026-12-27-tour-guiado-sistema",
    data: "27/12/2026",
    titulo: "Tour Guiado Interativo pelo Sistema (1º acesso + botão Tour)",
    resumo: "Novo guia interativo que abre automaticamente no primeiro login de cada painel e fica sempre disponível no topo para apresentar cada tela e funcionalidade.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Abertura automática no 1º acesso (salva por usuário e painel), com opção de rever a qualquer momento pelo botão 'Tour' na barra superior, no menu do seu avatar ou dentro do '?'.",
      },
      {
        tipo: "acrescentado",
        texto: "Roteiro adaptado para todos os 8 painéis e módulos habilitados: explica o que cada tela faz, lista tarefas principais, dicas práticas e traz um 'Mapa de telas' completo.",
      },
      {
        tipo: "acrescentado",
        texto: "Modo guiado flutuante: clique em 'Abrir esta tela no modo guiado' para navegar pelas telas reais enquanto o card compacto acompanha no canto inferior direito.",
      },
    ],
  },
  {
    id: "2026-12-27-fase3-escala-saas",
    data: "27/12/2026",
    titulo: "Fase 3: Presets de Onboarding, Domínio Próprio, Automação WhatsApp e Backup .ZIP",
    resumo: "Quatro recursos para escala comercial SaaS: presets de módulos por perfil, domínio próprio por imobiliária com checagem de DNS, automações de WhatsApp e backup completo em 1 clique.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Onboarding Expresso & Módulos: presets prontos (Imobiliária MCMV/Lançamentos, Revenda & Locação, Consórcios & Crédito e Operação Completa) ligando/desligando menus em 1 clique.",
      },
      {
        tipo: "acrescentado",
        texto: "Domínio próprio (White-Label Multi-Domínio): configure crm.suaimobiliaria.com.br em Identidade Visual com verificação de DNS (CNAME/A) e abertura automática do portal exclusivo da empresa.",
      },
      {
        tipo: "acrescentado",
        texto: "Automações de WhatsApp: boas-vindas automática para novo lead (webhook, site e vitrine), aviso ao corretor ao receber/reativar lead e parabéns automático de aniversário no cron diário.",
      },
      {
        tipo: "acrescentado",
        texto: "Backup Completo em 1 clique (.ZIP): baixe 10 planilhas Excel + JSON completo em Configurações → Plano e cobrança (sem senhas ou tokens, auditado e protegido por rate limit).",
      },
    ],
  },
  {
    id: "2026-12-27-fase2-seguranca-automacoes",
    data: "27/12/2026",
    titulo: "Fase 2: Blindagem de Segurança, Rate Limit / Bloqueio de IP e Cron Diário",
    resumo: "Reforçamos cabeçalhos HTTP de segurança, proteção anti-spam com bloqueio automático de IP auditado em Logs & Auditoria e automações diárias de aniversário e trial.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Cabeçalhos de segurança (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy mantendo microfone no chat e CSP estrutural) e proteção contra XSS em anexos de chat.",
      },
      {
        tipo: "acrescentado",
        texto: "Rate limit e bloqueio temporário de IP anti-spam em webhooks (/leads e /asaas), APIs públicas, login, cadastro, recuperação de senha, captura de leads (Site, Vitrine e Cartão Bio) e envio público de documentos, com auditoria na aba Segurança do Super-Admin.",
      },
      {
        tipo: "acrescentado",
        texto: "Cron diário (/api/cron/vencimentos): agora também envia notificações automáticas de aniversário de clientes (sem duplicar no dia) e alertas de vencimento de trial (D-3, D-1, hoje e expirado) para Gestores e Super-Admin.",
      },
      {
        tipo: "modificado",
        texto: "Comparação em tempo constante (timingSafeEqual) para CRON_SECRET e botão de execução manual em Configurações → Webhooks também processando aniversariantes do dia.",
      },
    ],
  },
  {
    id: "2026-12-27-fase1-fechamento-fluxos",
    data: "27/12/2026",
    titulo: "Fase 1: Indicação Automática, Etiquetas no Kanban, Web Push e Resumo do Dia",
    resumo: "Fechamos 7 fluxos ponta a ponta: indicação com crédito automático, template de consórcio, atalhos do Gestor, reativação por webhook, etiquetas no Kanban, Resumo do Dia e Web Push real.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Programa de Indicação: o link /cadastro?ref=CODIGO vincula a nova imobiliária a quem indicou e credita R$ 100,00 automaticamente quando a 1ª fatura for paga, com aviso no sininho.",
      },
      {
        tipo: "modificado",
        texto: "Consórcio: novas simulações já abrem com o modelo padrão da empresa (cor, tagline, capa, KPIs e slides extras).",
      },
      {
        tipo: "acrescentado",
        texto: "Menu Configurações do Gestor: atalhos para Onboarding expresso, Indique uma imobiliária e Status do sistema.",
      },
      {
        tipo: "modificado",
        texto: "Webhooks de leads: se o contato já tinha um lead perdido, ele é reativado (mantendo o corretor anterior se ativo) e a liderança é avisada.",
      },
      {
        tipo: "acrescentado",
        texto: "Kanban de Leads e Pastas: etiquetas coloridas nos cards e filtro por etiqueta na barra de filtros.",
      },
      {
        tipo: "acrescentado",
        texto: "Início dos painéis: card Resumo do Dia com compromissos, pastas com pendência e leads aguardando retorno.",
      },
      {
        tipo: "acrescentado",
        texto: "Notificações Push nativas (PWA): novas notificações agora chegam no celular/computador mesmo com o sistema fechado (requer ativar o sino de push).",
      },
    ],
  },
  {
    id: "2026-12-23-suite-30-melhorias-completas",
    data: "23/12/2026",
    titulo: "Pacote Completo de 30 Melhorias (Site, Leads, Consórcio Pro, DRE/ROI, Squads e Copiloto IA)",
    resumo: "30 novas ferramentas em 5 ondas: Pixel Meta/GA4, Assistente Virtual 3 passos, Etiquetas, Power Dialer, Vitrine de Cartas Contempladas, DRE, Fluxo de Caixa, ROI, Squads, Copiloto IA, /status e Indicações.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Site & Captação: Pixel Meta Ads & GA4 configuráveis em Identidade Visual, atalho Anuncie seu Imóvel, Assistente Virtual 3 passos flutuante no site, mapeamento Meta Lead Ads e reativação automática de leads perdidos com alerta no sininho.",
      },
      {
        tipo: "acrescentado",
        texto: "Leads & Produtividade: Etiquetas coloridas em Leads/Pré-cadastros, Modo Campanha (Power Dialer), Ações em Massa, Pesquisa de Satisfação 1 clique (/avaliar/[token]), Busca global Ctrl+K em Pastas e Consórcios e Grade Semanal de Horários na Agenda.",
      },
      {
        tipo: "acrescentado",
        texto: "Consórcio Pro: Salvar Template padrão da empresa, Rastreio de tempo por slide, Modo Apresentação ao Vivo (Tela Cheia / tecla F), Simuladores Quitação de Financiamento e Alugar + Consórcio, Lembrete de Assembleia WhatsApp e Vitrine Pública de Cartas Contempladas (/cartas/[slug]).",
      },
      {
        tipo: "acrescentado",
        texto: "Gestão, Financeiro & SaaS: Produtividade CCA nos Dashboards, DRE Gerencial, Previsão de Fluxo de Caixa 30/60/90d, ROI por Canal de Marketing, Medalhas Gamificadas, Equipes/Squads com metas coletivas, Copiloto NT (IA) em /gestor/ia, Página de Status (/status) e Programa Indique uma Imobiliária (/gestor/indicacoes).",
      },
    ],
  },
  {
    id: "2026-12-22-mega-pacote-22-melhorias",
    data: "22/12/2026",
    titulo: "Mega Pacote de 22 Melhorias (Site White-Label, IA OCR, Consórcio Pro, SLA, Push e SaaS)",
    resumo: "Entrega completa em 6 ondas cobrindo personalização do site da imobiliária, conversão no Kanban, automação de crédito/docs, pós-venda de consórcio, gestão/comissões e escala SaaS.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Site / Portal White-Label: Editor completo em Identidade Visual (Hero, WhatsApp flutuante, Instagram, CRECI, endereço e seções visíveis), Calculadora de Poder de Compra instantânea e seção de Depoimentos.",
      },
      {
        tipo: "acrescentado",
        texto: "Conversão & Kanban: Termômetro de Leads (Frio/Morno/Quente 🔥), botão Online/Offline de plantão na roleta, Cadência ativa D+1/D+3/D+7/D+15 na Fila de Hoje e Comparador Público de Propostas (/comparativo/[token]).",
      },
      {
        tipo: "acrescentado",
        texto: "Crédito, Documentos & IA: Baixar pasta completa em .ZIP (1 clique), Leitura automática de documentos por IA (OCR Gemini), Portal de Rastreio do Cliente (/acompanhar/[token]) e Autorização LGPD/Crédito com assinatura digital (/assinar-credito/[token]).",
      },
      {
        tipo: "acrescentado",
        texto: "Consórcio Pro: Calendário de Assembleias com alerta no sino (5d), Histórico de Médias de Lance por grupo e Jornada Pós-Venda das Cotas (parcelas pagas, lances, contemplação e faturamento).",
      },
      {
        tipo: "acrescentado",
        texto: "Gestão, Comissões & Push: Split/Rateio de Comissões com Recibo PDF, Ranking de Tempo Médio de 1º Atendimento (SLA da Equipe) nos Dashboards e Notificações Push nativas (Web Push PWA).",
      },
      {
        tipo: "acrescentado",
        texto: "Escala SaaS: Checkout Asaas (Pix/Boleto/Cartão) nas faturas, Onboarding Expresso em 2 minutos (/gestor/onboarding-expresso), Alertas automáticos de limite 80%/100% e Central de Métricas SaaS (ARR, ARPU, Conversão, Churn e Consumo de IA) no /super-admin.",
      },
    ],
  },
  {
    id: "2026-12-22-portal-virtus-captacao-leads-crm",
    data: "22/12/2026",
    titulo: "Captação de Leads do Site da Virtus direto para o CRM + Parceiros Consórcio",
    resumo: "Visitantes do site da imobiliária (/entrar/virtus) agora preenchem o formulário de atendimento e caem direto no Kanban com distribuição automática pela roleta.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Formulário público de captação de leads no site (/entrar/[slug]#contato) integrado direto ao CRM: cria cliente + lead (origem 'Site Virtus'), distribui automaticamente pela roleta de corretores e dispara notificação no sininho para o corretor e liderança.",
      },
      {
        tipo: "acrescentado",
        texto: "Seção Consórcio · Parceiros Oficiais destacando Embracon (Imóveis) e Consórcio Nacional Volkswagen (Veículos) com logos oficiais e botão 'Simular carta' pré-selecionando o interesse no formulário.",
      },
      {
        tipo: "modificado",
        texto: "Login da equipe tornado discreto em modal ('Área restrita') e rodapé atualizado com créditos do desenvolvedor (Bruno Freitas + GitHub).",
      },
    ],
  },
  {
    id: "2026-12-22-portal-login-white-label-virtus",
    data: "22/12/2026",
    titulo: "Site / Portal de Login Exclusivo por Imobiliária (Modelo Virtus)",
    resumo: "Toda imobiliária que fechar o sistema agora ganha automaticamente um site institucional de luxo com login integrado (/entrar/[slug]).",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Portal de Login White-Label em /entrar/[slug] (ex.: /entrar/virtus) inspirado no repositório virtus-site (visual dark + dourado #CFA456, emblema/logo oficiais da Virtus, faixa de serviços, vitrine de imóveis e formulário de login com 2FA).",
      },
      {
        tipo: "acrescentado",
        texto: "Atalhos 'Abrir Portal da Empresa' e 'Copiar link de login' em Configurações → Identidade Visual e botão 'Site Login' em cada empresa no painel Super-Admin.",
      },
    ],
  },
  {
    id: "2026-12-22-cartao-bio-nfc-aniversariantes-validade-csv",
    data: "22/12/2026",
    titulo: "Cartão Digital / Link na Bio & NFC, Aniversariantes, Validade Caixa e Exportação Excel",
    resumo: "Link na Bio com 12 temas + NFC integrado ao Kanban, card de aniversariantes, validade da aprovação Caixa e exportação CSV.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Cartão Digital / Link na Bio & NFC (/corretor/meu-cartao, /gestor/meu-cartao e página pública /c/[slug]) com os 12 temas do meuslinks-bio, botão 'Salvar contato na agenda (vCard .vcf)', QR Code, Vitrine e formulário de captação que envia o lead direto para o Kanban do corretor.",
      },
      {
        tipo: "acrescentado",
        texto: "Card de Aniversariantes (hoje e próximos 7 dias) no Início com botão de parabéns em 1 clique no WhatsApp.",
      },
      {
        tipo: "acrescentado",
        texto: "Alerta automático de validade da aprovação Caixa (90 e 180 dias) no topo das pastas aprovadas.",
      },
      {
        tipo: "acrescentado",
        texto: "Botão 'Exportar Excel (CSV)' na Gestão de Leads e nos Pré-cadastros (exclusivo para Gestor, Coordenador e Super-Admin).",
      },
    ],
  },
  {
    id: "2026-12-21-pacote-5-comercial-visitas-webhooks",
    data: "21/12/2026",
    titulo: "Resumo p/ Grupo WhatsApp, Filtros no Kanban, Termo de Visita Digital, Entrada Parcelada e Testador de Webhook",
    resumo: "Novo pacote com 5 ferramentas para acelerar reuniões, visitas, propostas e integrações.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Botões 'Resumo p/ Grupo WhatsApp' e 'Copiar resumo' no Relatório de Reunião dos Dashboards com números do período e Top 3 Corretores formatados com emojis.",
      },
      {
        tipo: "acrescentado",
        texto: "Filtros rápidos de Corretor e Empreendimento direto no topo dos quadros Kanban (com botão Limpar filtros).",
      },
      {
        tipo: "acrescentado",
        texto: "Termo de Visita Digital na aba do Lead (assinatura na tela do celular ou por link público /visita/[token] + comprovante em PDF para proteção de comissão).",
      },
      {
        tipo: "acrescentado",
        texto: "Simulador de Parcelamento da Entrada (Sinal + Mensais + Intermediárias + Chaves) dentro do Simulador Caixa/MCMV, já saindo no WhatsApp e no PDF timbrado.",
      },
      {
        tipo: "acrescentado",
        texto: "Botão 'Enviar lead de teste' e guia rápido de integração (Meta Ads, Zapier, Make, n8n) em Configurações → Webhooks.",
      },
    ],
  },
  {
    id: "2026-12-19-pacote-5-melhorias-saas-corretor",
    data: "19/12/2026",
    titulo: "Fila de Hoje do Corretor, Checklist Inteligente, Central de Erros, Painel SaaS e PDF Timbrado",
    resumo: "Novo pacote com 5 recursos de produtividade comercial, análise de crédito e gestão global do SaaS.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Card 'Sua Fila de Hoje' no início do painel do Corretor destacando simulações abertas nas últimas 48h, pastas com pendência/doc recusado e leads parados +48h com botão de 1 clique no WhatsApp.",
      },
      {
        tipo: "acrescentado",
        texto: "Checklist inteligente de documentos por perfil do cliente (CLT Solteiro, CLT Casado, Autônomo, PJ + cotista FGTS 3+ anos) integrado ao Pré-cadastro e ao botão de cobrança no WhatsApp.",
      },
      {
        tipo: "acrescentado",
        texto: "Central de Chamados & Erros do Sistema (/super-admin/erros) reunindo relatos de todas as empresas com status (Aberto / Em análise / Resolvido), resposta direta e notificação ao usuário.",
      },
      {
        tipo: "acrescentado",
        texto: "Painel SaaS expandido no Super-Admin com KPIs de Trials vencendo (7d) e Inadimplentes, filtros rápidos, botão '+14d Trial' e emissão de fatura em 1 clique.",
      },
      {
        tipo: "acrescentado",
        texto: "Botão 'Baixar PDF timbrado' no Simulador MCMV / Caixa e no Simulador Pro de Consórcio para gerar propostas prontas para enviar no WhatsApp.",
      },
    ],
  },
  {
    id: "2026-12-18-comprovantes-excluir-responsivo",
    data: "18/12/2026",
    titulo: "Botão Excluir nos Comprovantes & Correção de Visualização para Corretor",
    resumo: "Corrigido o corte horizontal na ficha de Pré-cadastro em notebooks e liberada a exclusão direta de comprovantes anexados.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Botão 'Excluir' (move para a lixeira) diretamente nos comprovantes de Aprovação, Condicionado, Restrição/Reprovação e QV/Etapa para Correspondente, Gestor e Super-Admin.",
      },
      {
        tipo: "corrigido",
        texto: "Ajuste de largura responsiva na ficha de Pré-cadastro para que os botões 'Visualizar' e 'Baixar' dos comprovantes fiquem sempre visíveis para o Corretor em qualquer tela de notebook.",
      },
    ],
  },
  {
    id: "2026-12-18-transferir-corretor-precadastro",
    data: "18/12/2026",
    titulo: "Botão Transferir Corretor direto na Pasta de Pré-cadastro",
    resumo: "Gestor, Coordenador e Super-Admin agora podem transferir o cliente (pasta + lead + tarefas) para outro corretor em 1 clique.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Botão 'Transferir corretor' no topo da ficha de Pré-cadastro (exclusivo para Gestor, Coordenador e Super-Admin), transferindo automaticamente a pasta, o lead vinculado e as tarefas em aberto com registro no histórico e notificação.",
      },
    ],
  },
  {
    id: "2026-12-18-carta-cancelamento-correspondente",
    data: "18/12/2026",
    titulo: "Trava na Coluna Carta de Cancelamento (Exclusivo Correspondente)",
    resumo: "Apenas o Correspondente pode mover pastas de clientes para a etapa Carta de Cancelamento.",
    itens: [
      {
        tipo: "modificado",
        texto: "Movimentação de pré-cadastros para 'Carta de Cancelamento' restrita exclusivamente ao perfil Correspondente (e Super-Admin).",
      },
    ],
  },
  {
    id: "2026-12-18-audio-chat-erros-prints",
    data: "18/12/2026",
    titulo: "Mensagens de Áudio & Chat Exclusivo de Erros do Sistema",
    resumo: "Agora todos os chats do CRM aceitam gravação de áudio e há um canal exclusivo no topo para reportar erros com prints.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Botão de microfone (🎤) em todos os chats do sistema (Pré-cadastros, Reservas, Repasses, Kanban e Central de Mensagens) para gravar e ouvir mensagens de áudio direto na tela.",
      },
      {
        tipo: "acrescentado",
        texto: "Chat exclusivo de Erros do Sistema (ícone 🐛 na barra superior) com envio de texto, áudio e anexagem/colagem direta de prints da tela (Ctrl+V), notificando automaticamente Gestor e Super-Admin.",
      },
    ],
  },
  {
    id: "2026-12-18-trava-corretor-aprov-cond-reprov",
    data: "18/12/2026",
    titulo: "Trava de Segurança para Corretores em Aprovados, Condicionados e Reprovados",
    resumo: "Corretores não podem mais movimentar ou alterar pastas de clientes nas etapas Aprovado, Condicionado ou Reprovado.",
    itens: [
      {
        tipo: "modificado",
        texto: "Bloqueio no Kanban e na ficha de Pré-cadastro impedindo corretores de mover ou editar clientes em Aprovado, Condicionado e Reprovado (liberado apenas para Correspondente, Gestor e Super-Admin).",
      },
    ],
  },
  {
    id: "2026-12-18-multi-upload-docs",
    data: "18/12/2026",
    titulo: "Envio de Múltiplos Arquivos por Vez",
    resumo: "Agora é possível selecionar e anexar vários PDFs ou imagens de uma só vez em comprovantes e documentos.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Seleção múltipla de arquivos nos comprovantes de Aprovação, Condicionado, Restrição/Reprovação, QV/Etapa e na aba geral de Documentos, com envio automático em sequência e indicador de progresso.",
      },
    ],
  },
  {
    id: "2026-12-18-editar-planos-completo-home",
    data: "18/12/2026",
    titulo: "Edição Completa de Planos (Limites, Benefícios e Site Inicial)",
    resumo: "Super-Admin agora edita valores, limites de uso e benefícios de cada plano com reflexo automático na página inicial do site.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Modal completo 'Editar' em cada plano (/gestor/configuracoes/plano) para alterar nome, descrição, valor mensal, preço riscado, limites (usuários, leads, empreendimentos e IA/mês, com opção Ilimitado) e a lista de benefícios.",
      },
      {
        tipo: "modificado",
        texto: "Página inicial pública (/) sincronizada em tempo real com os planos configurados no banco de dados (cards, tabela comparativa, faixa de fundadores e FAQ).",
      },
    ],
  },
  {
    id: "2026-12-18-editar-planos-faturas",
    data: "18/12/2026",
    titulo: "Edição de Valores de Planos e Faturas (Super-Admin)",
    resumo: "Agora o Super-Admin pode editar diretamente os valores mensais dos planos e o valor das faturas na tela Plano e cobrança.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Botão de edição (lápis) nos cards dos planos (Trial, Starter, Profissional e Ilimitado) e nas faturas em Configurações → Plano e cobrança, com salvamento persistente no banco de dados.",
      },
    ],
  },
  {
    id: "2026-12-18-meta-pastas-fogos",
    data: "18/12/2026",
    titulo: "Meta Individual de Pastas Subidas & Modal Festivo na Gamificação",
    resumo: "Novo acompanhamento de metas de pastas por corretor (definida pelo Gestor) com surpresa festiva na virada do mês.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Meta individual de Pastas Subidas na tela de Metas & Gamificação (/gestor/metas), definida exclusivamente pelo Gestor com barra de progresso no ranking e pódio.",
      },
      {
        tipo: "acrescentado",
        texto: "Modal festivo com fogos de artifício animados na virada do mês ('Parabéns! Você foi promovido/promovida!') para o corretor que não atingir sua meta individual de pastas, com botão de prévia para o Gestor.",
      },
    ],
  },
  {
    id: "2026-12-18-doc-obs-changelog",
    data: "18/12/2026",
    titulo: "Observações na Documentação & Sino de Atualizações",
    resumo: "Novo campo de pendências na aba de documentos e histórico completo de novidades direto na barra superior.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Campo de Observações / Pendências na aba de Documentos do Pré-cadastro, com destaque automático quando a pasta estiver em 'Faltando documentação', atalhos rápidos e notificação ao corretor.",
      },
      {
        tipo: "acrescentado",
        texto: "Botão de Atualizações do Sistema na barra superior listando todas as entregas (inclusive retroativas) com data e categoria (Acrescentado, Modificado e Corrigido).",
      },
      {
        tipo: "modificado",
        texto: "O botão 'Pedir pendências no WhatsApp' agora inclui automaticamente as observações registradas na documentação.",
      },
    ],
  },
  {
    id: "2026-12-18-produtividade-5x",
    data: "18/12/2026",
    titulo: "Simulador MCMV/Caixa, SLA no Kanban, Relatório Semanal e App PWA",
    resumo: "Pacote com 5 ferramentas de produtividade e conversão para corretores, correspondentes e gestores.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Simulador MCMV / Caixa (SAC × PRICE, faixas 1 a 4 + SBPE, subsídio estimado) dentro da ficha de Leads e Pré-cadastros, com link público rastreado e aviso no sino quando o cliente abre.",
      },
      {
        tipo: "acrescentado",
        texto: "Botão de cobrança inteligente de documentos no WhatsApp (1 clique) listando documentos faltantes e recusados já com link seguro.",
      },
      {
        tipo: "acrescentado",
        texto: "Alertas visuais de SLA no Kanban (borda amarela >24h, vermelha >48h) e filtro rápido no topo para exibir apenas pastas paradas.",
      },
      {
        tipo: "acrescentado",
        texto: "Relatório de Reunião Semanal & Fechamento do Mês nos Dashboards com exportação em 1 clique para PDF e Excel (CSV).",
      },
      {
        tipo: "acrescentado",
        texto: "Suporte a PWA instalável no celular (Android e iPhone) com botão 'Instalar App' na barra superior.",
      },
    ],
  },
  {
    id: "2026-12-17-kanban-tempo-real",
    data: "17/12/2026",
    titulo: "Kanban em Tempo Real, Anexos no QV e Alerta de Pasta Duplicada",
    resumo: "Sincronização automática dos quadros e melhorias no fluxo de crédito.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Quadros Kanban em tempo real (● Ao vivo): atualiza automaticamente a cada 6 segundos sem precisar apertar F5.",
      },
      {
        tipo: "acrescentado",
        texto: "Área de anexar documentos na coluna QV, com opção para habilitar individualmente em qualquer coluna em 'Personalizar Kanban'.",
      },
      {
        tipo: "modificado",
        texto: "Modal de alerta destacado quando alguém tenta subir uma pasta de pré-cadastro que já existe no sistema.",
      },
      {
        tipo: "corrigido",
        texto: "Compressão automática de fotos enviadas pelo celular para evitar erro de limite de tamanho no envio de documentos.",
      },
    ],
  },
  {
    id: "2026-12-17-consorcio-pro",
    data: "17/12/2026",
    titulo: "Painel Consórcio Pro Completo",
    resumo: "Novo módulo de consórcios com simulador avançado, link público rastreado e gestão de comissões.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Simulador Pro 3 modos com atalhos Embracon (Imóveis) e Consórcio Nacional Volkswagen (Veículos), 4 comparativos, tabela mês a mês + gráfico e Oferta Tripla.",
      },
      {
        tipo: "acrescentado",
        texto: "Link público de simulação (/simulacao/[token]) com rastreio de visualizações e notificação em tempo real ao corretor.",
      },
      {
        tipo: "acrescentado",
        texto: "Gestão de Administradoras/Grupos e Comissões/Estornos de Consórcio com exportação CSV.",
      },
    ],
  },
  {
    id: "2026-12-16-funil-modulos-lixeira",
    data: "16/12/2026",
    titulo: "Funil Personalizado, Controle de Módulos e Lixeira de Documentos",
    resumo: "Mais controle para o gestor personalizar o CRM e recuperar arquivos excluídos.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Funil Personalizado nos Dashboards (Canais → Prospecção → Documentação → Aprov/Cond → Vendas) com filtros de período e corretor.",
      },
      {
        tipo: "acrescentado",
        texto: "Configuração para Gestor/Super-Admin habilitar ou desabilitar módulos da barra superior globalmente ou por perfil (incluindo preset Modo Enxuto).",
      },
      {
        tipo: "acrescentado",
        texto: "Lixeira de documentos com restauração em 1 clique e botão 'Copiar ficha do cliente' na pasta de Pré-cadastro.",
      },
      {
        tipo: "corrigido",
        texto: "Bloqueio definitivo de pré-cadastro duplicado por Lead, CPF ou CNPJ mesmo após aprovação e proteção contra exclusão de Leads com pasta aprovada.",
      },
    ],
  },
  {
    id: "2026-12-15-visualizador-qv-documentos",
    data: "15/12/2026",
    titulo: "Visualizador Avançado de Documentos, Trava QV e Renomear Arquivos",
    resumo: "Agilidade na conferência de documentos pelo correspondente e mais segurança no fluxo de QV.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Visualizador avançado com zoom 50%–400% com arrastar livre (pan), navegação rápida (Anterior/Próximo, setas e Aprovar e próximo) e modo 'Comparar 2 docs' lado a lado.",
      },
      {
        tipo: "acrescentado",
        texto: "Botão para editar/renomear categoria e tipo de documentos já anexados + novo tipo 'Declaração de Cancelamento CCA'.",
      },
      {
        tipo: "modificado",
        texto: "Trava de saída da coluna QV: apenas Correspondente, Gestor ou Super-Admin podem retirar uma pasta de QV.",
      },
    ],
  },
  {
    id: "2026-12-14-dependentes-regime-transferencia",
    data: "14/12/2026",
    titulo: "Regime de Bens, Dependentes, Trava de Campos e Transferência de Leads",
    resumo: "Cadastro de clientes ainda mais completo e garantia de pastas completas antes de irem para análise.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Campo obrigatório 'Regime de bens do casamento' ao selecionar Estado civil = Casado(a) e blocos dinâmicos para adicionar dependentes.",
      },
      {
        tipo: "acrescentado",
        texto: "Trava de campos obrigatórios ao mover pasta para 'Aguardando correspondente', listando exatamente o que falta preencher.",
      },
      {
        tipo: "modificado",
        texto: "Transferência de Lead entre corretores agora transfere automaticamente todos os pré-cadastros (pastas) e tarefas vinculadas.",
      },
      {
        tipo: "modificado",
        texto: "Layout do Kanban expandido em tela cheia (sem limite de largura) e botão 'Voltar para o Kanban' na pasta de Pré-cadastro.",
      },
      {
        tipo: "corrigido",
        texto: "Clique em notificação não lida no sino passa a marcá-la como lida automaticamente.",
      },
    ],
  },
  {
    id: "2026-12-11-comprovantes-usuarios",
    data: "11/12/2026",
    titulo: "Comprovantes de Condicionado/Restrição/Reprovado e Gestão de Usuários",
    resumo: "Anexo padronizado de pareceres em todas as decisões de crédito e ações rápidas de equipe.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Cards dedicados no topo da pasta de Pré-cadastro para subir comprovantes de Crédito Condicionado, Restrição e Reprovado (igual ao de Aprovado).",
      },
      {
        tipo: "acrescentado",
        texto: "Botões diretos de Desativar/Reativar e Excluir usuário na tela de Usuários e Equipes.",
      },
    ],
  },
  {
    id: "2026-12-10-notificacoes-som-obrigatorios",
    data: "10/12/2026",
    titulo: "Notificações com Pop-up e Som, Responsividade Mobile e 12 Campos Obrigatórios",
    resumo: "Alertas imediatos na tela, melhor experiência no celular e padronização do cadastro de leads.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Pop-up automático e alerta sonoro em tempo real para notificações (com botão para silenciar).",
      },
      {
        tipo: "acrescentado",
        texto: "12 campos obrigatórios no cadastro de Leads (incluindo 'Tem 3 anos de carteira assinada?', 'Possui dependente(s)?' e Tipo de Imóvel: Novo / Usado / Ambos).",
      },
      {
        tipo: "modificado",
        texto: "Responsividade ajustada para celulares, tablets e telas largas, destaque visual em todas as abas e alerta/rolagem automática para campos obrigatórios faltantes.",
      },
      {
        tipo: "modificado",
        texto: "Corretor liberado para mover pastas para 'Aguardando correspondente', 'Faltando documento' e 'Anexando documento'.",
      },
    ],
  },
  {
    id: "2026-12-09-performance-personalizar-kanban",
    data: "09/12/2026",
    titulo: "Personalizar Kanban, Visualizador Próprio e Otimização de Performance",
    resumo: "Sistema muito mais rápido e quadros personalizáveis diretamente pelo Gestor e Correspondente.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Botão 'Personalizar Kanban' para criar, editar cor/nome, reordenar e excluir colunas, além de redimensionar colunas e modo Sem Rolagem.",
      },
      {
        tipo: "acrescentado",
        texto: "Visualizador próprio de documentos (imagens + PDF), Comprovante de Aprovação no Pré-cadastro e bloqueio de Lead duplicado por CPF/CNPJ.",
      },
      {
        tipo: "modificado",
        texto: "Otimização de performance (Fases 1 e 2): eliminação de queries N+1 nos Kanbans, índices compostos no banco, servidor em São Paulo (gru1) e atualizações otimistas.",
      },
      {
        tipo: "modificado",
        texto: "Prioridade FIFO (mais antigos no topo) em todos os Kanbans e máscara monetária brasileira em todos os campos de valor.",
      },
    ],
  },
  {
    id: "2026-12-08-central-logs",
    data: "08/12/2026",
    titulo: "Central de Logs & Auditoria (Super-Admin)",
    resumo: "Rastreamento completo de alterações, logins, segurança e erros em um só lugar.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Central de Logs (/super-admin/logs) com histórico antes → depois, eventos de login/2FA (IP e dispositivo), captura automática de erros e exportação CSV.",
      },
    ],
  },
  {
    id: "2026-12-04-painel-consorcio-pf-pj",
    data: "04/12/2026",
    titulo: "Painel Consórcio, Documentação PF/PJ e Revisão de Segurança",
    resumo: "Lançamento do 8º painel exclusivo para Consórcios e separação de documentos Pessoa Física e Jurídica.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Criação do 8º painel exclusivo (/consorcio) com perfil dedicado CONSORCIO, Simulador Virtus, Kanban, Leads, Agenda e Mensagens.",
      },
      {
        tipo: "acrescentado",
        texto: "Separação de documentação Pessoa Física (PF) e Pessoa Jurídica (PJ) no CRM e no link público de upload, com suporte a CNPJ/Razão Social.",
      },
      {
        tipo: "corrigido",
        texto: "Revisão de segurança: gravação persistente do upload público, códigos de recuperação 2FA, corte de sessão ao desativar usuário e proteção de webhooks.",
      },
    ],
  },
  {
    id: "2026-12-02-suite-chat-cadencia-locacoes",
    data: "02/12/2026",
    titulo: "Chat Rápido no Kanban, Cadência, Locações e White-Label",
    resumo: "Grande pacote de produtividade comercial e comunicação integrada.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Chat rápido direto nos cards do Kanban, alerta de documentos recusados, Cadência D+0..D+7, Aceite Online de Proposta e Agenda Google Calendar + WhatsApp.",
      },
      {
        tipo: "acrescentado",
        texto: "Módulo de Locações, Onboarding guiado em 5 passos, White-Label por empresa, Barra Mobile PWA e Manual Oficial do Sistema.",
      },
      {
        tipo: "modificado",
        texto: "Deslize horizontal segurando o fundo do Kanban (Grab-to-Scroll).",
      },
    ],
  },
  {
    id: "2026-12-01-coordenador-dashboards-ferramentas",
    data: "01/12/2026",
    titulo: "Perfil Coordenador, Dashboards Personalizáveis e Ferramentas Rápidas",
    resumo: "Expansão dos perfis de gestão, gráficos executivos e atalhos na barra superior.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "Perfil Coordenador, Equipe do Correspondente, Grupos de Permissão, Central de Mensagens, Busca Global (Ctrl+K), Calculadora Financeira Rápida e Modo Privacidade LGPD.",
      },
      {
        tipo: "acrescentado",
        texto: "Dashboards personalizáveis com Raio-X dos Corretores, Espelho de Vendas clicável, Avaliador PDF, Assinatura Eletrônica Nativa, Upload Público de Documentos e Quadro de Chaves.",
      },
    ],
  },
  {
    id: "2026-11-30-lancamento-base",
    data: "30/11/2026",
    titulo: "Lançamento da Base Completa do NT CRM",
    resumo: "Estrutura inicial completa para gestão imobiliária de ponta a ponta.",
    itens: [
      {
        tipo: "acrescentado",
        texto: "6 painéis iniciais (Gestor, Imobiliária, Corretor, Correspondente, Cliente e Super-Admin), Workflow configurável, Leads, Pré-cadastros, Espelho de Unidades, Reservas, Repasses, Comissões, Roleta, 2FA, IA e Relatórios.",
      },
    ],
  },
];
