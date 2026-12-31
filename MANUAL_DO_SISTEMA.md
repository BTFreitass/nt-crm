# Manual Completo do Sistema — NT CRM

> **Última atualização:** 27/12/2026  
> **Auditoria de Segurança, Bugs & ABNT (27/12/2026):** Corrigidos IDORs em `/api/mensagens/anexo/[id]` e `/api/precadastros/[id]/zip` (com escopo para Correspondente e Imobiliária), XSS nos PDFs de Split/Relatório/Termo de Visita, SSRF na Evolution API, validação de protocolo em links externos, rate limit em `/anuncie` e `/assinar`, CSV injection nas exportações legadas e remoção do link `/corretor/consorcios` da Fila de Hoje. Adequações ABNT: acessibilidade NBR 17225 (skip link, `<button>` em notificações, `prefers-reduced-motion`), Estudo de Mercado NBR 14653 (nomenclatura + CRECI/data), impressão A4 NBR 14724 (`.documento-abnt`) e NBR ISO/IEC 27701/LGPD (canal DPO em `/privacidade` + anonimização irreversível de titular na ficha do lead).  
> **Tour Guiado Interativo (27/12/2026):** Abre automaticamente no primeiro acesso de cada usuário em cada painel (salvo por `usuarioId + perfil` no navegador) e permanece acessível pelo botão **Tour** na barra superior, no menu do avatar e no botão `?`. Mostra cada tela, o que fazer nela, dica prática, **Mapa de telas** clicável e **Modo guiado flutuante** para navegar pelas telas reais, respeitando os módulos ativos da empresa e isolando consórcios exclusivamente no painel `/consorcio`.  
> **Novidades da Fase 3 (27/12/2026):** Presets de módulos por perfil no Onboarding Expresso (`/gestor/onboarding-expresso`) e em Configurações → Módulos; Domínio Próprio por imobiliária (`portalConfig.dominioProprio`, validação de unicidade, verificação DNS CNAME → `cname.vercel-dns.com` / A → `76.76.21.21` e redirecionamento automático em `/` para `/entrar/[slug]`); Automações de WhatsApp (boas-vindas para novo lead, aviso ao corretor e parabéns automático de aniversário no cron diário, configuráveis em Configurações → Integrações); Exportação de Backup Completo em 1 clique (`GET /api/exportar/backup`, `.ZIP` com 10 CSVs Excel + JSON estruturado, sem segredos, auditado em Segurança).  
> **Novidades da Fase 2 (27/12/2026):** Security Headers em `next.config.ts` (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy com `microphone=(self)` e CSP estrutural); blindagem contra execução HTML/SVG em `/api/mensagens/anexo/[id]`; Rate Limit + bloqueio temporário automático de IP anti-spam (variável opcional `BLOCKED_IPS` separada por vírgulas, logs em `/super-admin/logs` → aba Segurança) aplicado em webhooks, auth, cadastro, formulários públicos e upload público; Cron diário (`/api/cron/vencimentos`, protegido por `CRON_SECRET` com `timingSafeEqual`) agora dispara avisos de aniversário de clientes e alertas de vencimento de trials (D-3, D-1, hoje e expirado).  
> **Novidades da Fase 1 (27/12/2026):** Programa de Indicação automático (`/cadastro?ref=CODIGO` → R$ 100,00 de crédito na 1ª fatura paga via webhook Asaas); novas simulações de Consórcio abrem com o modelo padrão da empresa; atalhos Onboarding expresso / Indique uma imobiliária / Status em Configurações do Gestor; webhooks reativam leads perdidos; etiquetas coloridas e filtro por etiqueta nos Kanbans; card Resumo do Dia no Início; Web Push PWA real (configure `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (ou `VAPID_PUBLIC_KEY`), `VAPID_PRIVATE_KEY` e opcionalmente `VAPID_SUBJECT` na Vercel).  
> **URL de Produção:** https://nt-crm-eight.vercel.app  
> **Arquitetura:** Aplicação única Multi-Empresa (SaaS) com isolamento total por `empresaId`, banco PostgreSQL (Supabase), **8 painéis integrados** e 210+ rotas.

---

## 1. Visão Geral e Ciclo de Negócio

O **NT CRM** é um sistema completo de gestão imobiliária e correspondente bancário (CCA) que cobre toda a jornada do cliente em uma única plataforma:

```text
Captação / Vitrine / Portais / PDV
   ↓
Lead & Atendimento (Funil · Kanban · Match Inteligente · WhatsApp · IA)
   ↓
Pré-cadastro & Análise de Crédito (Correspondente CCA · Documentos · Chat)
   ↓
Reserva & Proposta (Espelho de Vendas · Trava Única · Assinatura Eletrônica)
   ↓
Contrato / Venda & Comissões (Regras · Lotes de Pagamento · Financeiro)
   ↓
Repasse Bancário (Kanban Unificado Gestor ↔ Correspondente · Cartório)
   ↓
Pós-Venda & Portal do Cliente (Unidades · Documentos · Assistência Técnica · NPS)
```

---

## 2. Os 8 Painéis de Acesso (Perfis)

Um mesmo usuário pode possuir um ou mais perfis. Ao entrar com múltiplos perfis, escolhe o painel em `/escolher-painel` ou alterna a qualquer momento pelo seletor no canto superior esquerdo. Usuários com perfil **GESTOR** têm acesso administrativo a todos os 8 painéis.

| Painel | Rota Base | Quem usa | Escopo de dados |
| :--- | :--- | :--- | :--- |
| **Gestor** | `/gestor` | Diretoria, gerência geral e administradores | Acesso total à empresa: cadastros, dashboards, workflow, aprovações, financeiro, relatórios, IA e configurações. |
| **Coordenador** | `/coordenador` | Coordenadores de vendas e líderes de equipe | Gestão operacional da equipe: dashboards, leads, pré-cadastros, reservas, disponibilidade, metas, comissões, repasses e agenda. |
| **Imobiliária** | `/imobiliaria` | Gerentes de imobiliárias parceiras | Visualiza e gerencia apenas os corretores, leads, pastas, reservas, comissões e grupos de permissão da própria imobiliária. |
| **Corretor** | `/corretor` | Corretores de imóveis | Vê seus próprios leads, agenda, desempenho individual, pré-cadastros, reservas, comissões, simulador, avaliador PDF, chaves e academia. |
| **Correspondente (CCA)** | `/correspondente` | Correspondente bancário e sua equipe | Fila e Kanban de pré-cadastros e repasses enviados a ele (idêntico ao do Gestor), chat direto, simulador, cadastro da própria equipe e grupos de permissão. |
| **Consórcio** | `/consorcio` | Especialistas e consultores de consórcio | Painel dedicado exclusivamente a consórcios: Simulador fiel à planilha Virtus, carteira de cotas & lances, andamento Kanban, leads próprios (o empreendimento é opcional no cadastro do lead), agenda e mensagens. Vê todas as cotas da empresa. |
| **Ponto de Venda (PDV)** | `/pdv` | Recepção de estandes e plantões | Cadastro rápido de visitantes, check-in de plantão, fila do "Corretor da Vez" e consulta ao Espelho de Vendas. |
| **Portal do Cliente** | `/cliente` | Comprador final | Consulta às próprias unidades, documentos da compra, pesquisas NPS e abertura de chamados de assistência técnica. |

---

## 3. Barra Superior e Ferramentas Globais

Presentes em todas as telas autenticadas do sistema (`AppShell`):

1. **Seletor de Painel:** Alterna instantaneamente entre os perfis permitidos ao usuário.
2. **Busca Inteligente (Lupa / `Ctrl+K` ou `Alt+G`):** Encontra leads, pessoas (por nome, telefone ou CPF), empreendimentos, telas do sistema e exibe automaticamente os **Últimos Acessos** quando o campo está vazio.
3. **Central de Mensagens (Ícone de Chat):** Caixa de mensagens estilo WhatsApp Web reunindo todas as conversas de Pré-cadastros, Repasses e Reservas entre Gestor, Coordenador, Imobiliária, Corretor e Correspondente — com respostas rápidas em 1 clique, notificação instantânea e **badge numérico de mensagens não lidas**.
4. **Calculadora Financeira Rápida (Ícone de Calculadora):** Abre um modal de qualquer tela com o simulador completo (PRICE/SAC, presets Minha Casa Minha Vida Faixas 1 a 4 + SBPE, FGTS, subsídio e botão de envio formatado para o WhatsApp).
5. **Modo Privacidade LGPD (Ícone de Olho):** Em 1 clique desfoca telefones, e-mails, CPFs e links de WhatsApp na tela para reuniões presenciais ou compartilhamento de tela (basta passar o mouse sobre o dado para revelar temporariamente).
6. **Ajuda Contextual (Ícone `?`):** Ao passar o cursor ou clicar, exibe uma explicação objetiva do que a tela atual faz e uma dica prática de uso.
7. **Sino de Notificações:** Alertas em tempo real de novas mensagens, mudanças de etapa, aprovações e vencimentos, com **filtro "Todas / Só não lidas"**.
8. **Últimos Acessos Automáticos:** Registra as últimas 6 telas visitadas por painel e exibe atalhos rápidos no Início do painel (com botão **Limpar**) e na Busca Global.
9. **Menu Inferior Mobile (PWA App-like):** No celular, barra fixa inferior estilo aplicativo nativo com atalhos rápidos (Início, Kanban/Pastas, Espelho, Chat e Agenda).
10. **Menu do Usuário:** Troca de tema (Claro/Escuro), Meus Dados (troca de senha e 2FA TOTP) e sair.

---

## 4. Módulos Comerciais e CRM

### 4.1 Início do Painel (`InicioPainel`)
- Contadores rápidos clicáveis de leads (novos, em atendimento, visitas, vencidos).
- **Card Últimos Acessos** com atalhos diretos e botão de limpar histórico.
- **Radar Anti-Perda (+48h):** Destaca automaticamente leads ativos sem interação há mais de 48h, com botão de reaquecimento em 1 clique no WhatsApp.
- Alerta de reservas pendentes de aprovação e vencidas.
- Ranking de corretores (para perfis de gestão), últimos leads, empreendimentos ativos, tarefas de hoje/atrasadas, calculadora financeira e links dos simuladores dos principais bancos (Caixa, BB, Bradesco, Santander, Itaú, Banese).

### 4.2 Gestão de Leads e Kanban Drag-and-Drop
- **Lista de Leads (`/leads`):** Filtros por situação, empreendimento, origem, corretor e busca rápida.
- **Kanban de Leads (`/leads/kanban`):**
  - Movimentação intuitiva **segurando e arrastando** cards entre colunas (drag-and-drop).
  - **Deslize horizontal do quadro (Grab-to-Scroll):** segure e arraste qualquer espaço livre do quadro ou cabeçalho das colunas para deslizar horizontalmente sem precisar usar a barra de rolagem inferior (disponível em todos os 5 quadros Kanban do sistema).
  - Barra superior de resumo: **Total no quadro**, **Volume total (R$)** e **Vencidos (SLA)**.
  - Total financeiro (R$) e contagem em cada coluna.
  - Filtro mensal por data de criação para não perder leads antigos de vista.
  - Cada card exibe valor estimado do imóvel, parcela mensal estimada, score, prazo de SLA e tags.
- **Ficha do Lead (`/leads/[id]`):**
  - Histórico completo (timeline de anotações, ligações, WhatsApp, e-mails, visitas e tarefas).
  - **Botão "Abrir pasta / Falar com Correspondente"** direto no cabeçalho quando o lead já possui pré-cadastro.
  - **Cadência Automática de Follow-up ("Gerar cadência"):** cria em 1 clique as tarefas programadas D+0 (WhatsApp), D+1 (Ligação), D+3 (Simulação) e D+7 (Reaquecimento) na agenda.
  - Templates de WhatsApp em 1 clique com **envio real via API WhatsApp** (Evolution API / Z-API / Cloud API quando configurada em Integrações) ou fallback automático para WhatsApp Web.
  - **Match Inteligente:** Cruza a renda familiar informada com as unidades disponíveis e sugere os imóveis compatíveis, permitindo selecionar 2 ou 3 opções para gerar um link comparativo lado a lado (`/comparar/[slug]`).
- **Importação de Planilha CSV (`/gestor/leads/importar`):** Importação em lote com modelo pronto, deduplicação automática por CPF/telefone/e-mail e opção de envio direto para a roleta de distribuição.
- **Funil de Vendas (`/funil`):** Taxas de conversão e gargalos entre cada etapa do processo comercial.
- **Agenda e Tarefas (`/agenda`):** Visão diária, semanal e mensal com controle de tarefas concluídas e atrasadas, além de botões de 1 clique para **Adicionar ao Google Calendar** e **Enviar lembrete de visita no WhatsApp**.

---

## 5. Catálogo, Disponibilidade e Captação

- **Empreendimentos (`/gestor/empreendimentos`):** Cadastro completo de incorporações, etapas, blocos/quadras, unidades, percentual de obra, previsão de entrega e vinculação de imobiliárias/correspondentes.
- **Espelho de Vendas (`/disponibilidade`):**
  - Mapa visual em tempo real de todas as unidades (Disponível, Reservada, Em processo, Vendida, Bloqueada).
  - **Legenda clicável:** Os 6 cards de resumo no topo filtram o espelho em 1 clique.
  - Barra proporcional de ocupação/vendas e botão de **Impressão / PDF**.
  - Clique na unidade para ver preço de tabela e iniciar reserva imediata.
- **Tabelas de Preço (`/tabelas-preco`):** Gestão de vigência, valores por unidade e séries de pagamento (Sinal, Mensal, Intermediária, Financiamento, Chaves) com indexadores.
- **Imóveis Avulsos e Revenda (`/imoveis`):** Carteira de imóveis de terceiros (venda e locação) com **gerador de descrição por IA**, integração automática com a Vitrine Pública e Feed XML para portais (ZAP, VivaReal, OLX).
- **Avaliador de Imóveis PDF (`/avaliador`):** Calcula valor sugerido de venda e locação comparando o R$/m² da carteira e gera laudo imprimível/PDF para reuniões de captação.
- **Quadro de Chaves (`/chaves`):** Controle de retirada e devolução de chaves para visitas, vistorias e fotos.
- **Materiais e Avisos (`/materiais`):** Central de books, plantas, tabelas PDF e comunicados internos.
- **Academia & Treinamentos (`/treinamentos`):** Biblioteca interna de vídeos curtos e playbooks comerciais para capacitação da equipe.

---

## 6. Crédito (CCA), Documentação, Reservas e Contratos

### 6.1 Kanban Unificado: Gestor = Correspondente
- Tanto **Pré-cadastros (`/pre-cadastros/kanban`)** quanto **Repasses (`/repasses/kanban`)** compartilham exatamente a **mesma visualização rica** para Gestor, Coordenador, Imobiliária, Corretor e Correspondente:
  - Botão **"+ Subir pasta"** direto no topo da tela de Pré-cadastros para criar pastas sem precisar abrir a ficha do lead antes.
  - **Chat rápido direto no card do Kanban** (ícone de mensagem nos cards de Pré-cadastros, Repasses e Reservas) para falar com o Correspondente sem sair do quadro.
  - Barra superior com total de processos, volume financeiro (R$) e vencidos (SLA).
  - Progresso de documentos direto no card (**`Docs: X/Y aprov.`**) e **alerta vermelho de documentos recusados** (`X recusado(s)`).
  - Valor do imóvel/financiamento, parcela estimada e filtro mensal.
  - Movimentação drag-and-drop respeitando regras de workflow e documentos obrigatórios.

### 6.2 Pré-cadastros, Documentação PF/PJ Separada e Upload Público
- Suporte a clientes **Pessoa Física (PF · CPF)** e **Pessoa Jurídica (PJ · CNPJ e Razão Social)** desde a criação do Lead até o Pré-cadastro.
- **Documentação separada em abas (`Pessoa Física (PF)` | `Pessoa Jurídica (PJ)` | `Processo / Imóvel` | `Todos`):** checklists específicos para PF (RG/CNH, CPF, renda, IRPF, FGTS, CTPS) e PJ (Cartão CNPJ, Contrato Social, faturamento 12m, balanço/DRE, IRPJ/DEFIS, CNDs), permitindo inclusive combinar documentos PF e PJ na mesma pasta.
- **Link Seguro de Envio de Documentos (`/enviar-documentos/[token]`):** O corretor ou correspondente gera um link público para o cliente alternar entre **PF** e **PJ** e subir fotos/PDFs direto pelo celular, sem precisar fazer login. Os arquivos (PDF, JPG, PNG, WEBP ou HEIC, até 3,5 MB; fotos grandes são reduzidas automaticamente no celular) vão para o armazenamento seguro e abrem normalmente na ficha do pré-cadastro. Limite de 60 arquivos por link.
- **Bloqueio de Duplicidade por CPF/CNPJ:** O sistema impede cadastrar o mesmo cliente duas vezes na mesma empresa verificando CPF e CNPJ em tempo real no formulário e no servidor, informando nome, etapa e corretor do lead já existente.
- **Cadastro Completo do Cliente (PF/PJ, Profissional e Observações):** Além de CPF/CNPJ, RG/Órgão emissor, Nacionalidade, Naturalidade, Nome da mãe, Cônjuge (nome/CPF) e endereço com complemento, inclui **Regime de trabalho**, **Profissão**, **Ocupação / Atividade exercida** (obrigatória quando o cliente é **Autônomo**), **Empresa onde trabalha**, **Data de admissão / início** e campo de **Observações gerais**.
- **Dados Completos do Cliente junto à Documentação no Pré-cadastro:** Na aba **Documentos & Dados do cliente** (aberta por padrão para o Correspondente), os dados cadastrais e profissionais completos do cliente aparecem editáveis logo junto aos documentos enviados, com salvamento direto e registro automático no Histórico.
- **Visualizador Próprio de Documentos no Sistema:** Clique no nome do arquivo ou no ícone de olho para abrir imagens (com controles de **Zoom 50%–250%** e **Rotação 90°**) e **PDFs incorporados** diretamente dentro da tela, sem sair do sistema, além de botões rápidos para **Baixar**, **Abrir em nova aba**, **Aprovar**, **Tirar aprovação (voltar para análise)** ou **Recusar** o documento.
- Chat interno integrado à Central de Mensagens.

### 6.3 Reservas, Propostas e Assinatura Eletrônica
- **Reservas (`/reservas` e `/reservas/kanban`):** Trava única no banco de dados (impede duas reservas ativas na mesma unidade), validade automática, aprovação comercial, associados (cônjuge, compositor de renda, cocomprador) e plano de parcelas.
- **Proposta Web/PDF com Aceite Online (`/proposta/[id]`):** Visualização limpa e imprimível da proposta comercial com **botão para o comprador aceitar online pelo celular**, gravando auditoria no Histórico e notificando corretor e gestores imediatamente.
- **Modelos de Contrato (`/gestor/contratos/modelos`):** Templates dinâmicos preenchidos automaticamente com os dados do comprador e da unidade.
- **Assinatura Eletrônica Nativa (`/gestor/assinaturas` e `/assinar/[token]`):** Geração de link seguro para assinatura pelo celular ou computador com registro de IP, data/hora e hash criptográfico SHA-256.

### 6.4 Simulador de Financiamento (`/simulador`)
- Cálculo em sistemas **PRICE** e **SAC**, presets automáticos de **Minha Casa Minha Vida (Faixas 1 a 4)** e **SBPE**, cálculo de FGTS, subsídio, poder de compra e envio do resumo formatado em 1 clique no WhatsApp.

---

## 7. Financeiro, Comissões e Pós-Venda

- **Repasses Bancários (`/repasses` e `/repasses/kanban`):** Aberto automaticamente na venda finalizada para acompanhar avaliação de engenharia, emissão de contrato bancário, registro em cartório e liquidação.
- **Comissões (`/comissoes`, `/comissoes/regras`, `/comissoes/lotes`):**
  - Regras configuráveis por especificidade (empreendimento, imobiliária, corretor).
  - Geração automática na venda, estorno automático em caso de distrato e suporte a cessão.
  - Fechamento de lotes de pagamento e controle de nota fiscal.
- **Financeiro Interno (`/gestor/financeiro`):** Contas a pagar e receber da imobiliária (tráfego pago, aluguel, equipe, receitas) com visão previsto x realizado.
- **Gestão de Locações (`/gestor/locacoes`, `/imobiliaria/locacoes`, `/corretor/locacoes`):** Contratos de aluguel, cálculo automático de taxa de administração e repasse líquido ao proprietário, reajuste por índice (IGP-M/IPCA/INCC) em 1 clique (somente Gestor, Coordenador e Imobiliária, entre -50% e 100%) e controle de vistoria de entrada/saída. Toda alteração fica no Histórico.
- **Consórcios Imobiliários (`/gestor/consorcios`, `/coordenador/consorcios`, `/imobiliaria/consorcios`, `/corretor/consorcios`, `/correspondente/consorcios`):** Simulador completo fiel à planilha Virtus (embutido, crédito líquido liberado, taxa adm + adesão na 1ª ou diluída 1ª–12ª + fundo reserva, seguro 0,061%, parcela reduzida 25/35/50%, contemplação no mês escolhido e tabela pós-contemplação com Sorteio, Fixo 25%, Fixo 50%, Lance Livre e Lance Máximo — Sem Seguro e Com Seguro, presets de 1 clique e envio no WhatsApp), além da gestão de cotas, lances e visão em colunas (Kanban). Cada perfil vê só as suas cotas (corretor as próprias, imobiliária as da sua equipe, gestor e correspondente todas) e toda alteração fica no Histórico.
- **Índices de Reajuste (`/gestor/indices`):** Cadastro mensal de INCC, IPCA e IGP-M com calculadora de correção acumulada.
- **Seguros Imobiliários (`/gestor/seguros`):** Controle de apólices e vigências de Seguro Fiança, Incêndio e Habitacional.
- **Assistência Técnica (`/gestor/pos-venda/assistencia`):** Gestão de chamados abertos pelos compradores pós-entrega.
- **Pesquisas de Satisfação / NPS (`/gestor/pos-venda/pesquisas`):** Medição de NPS e feedback dos clientes.
- **Portal do Cliente (`/cliente/*`):** Área exclusiva do comprador para acompanhar unidades, documentos da compra, pesquisas de satisfação e chamados de assistência técnica.

---

## 8. Dashboards Executivos, Metas, Relatórios e IA

### 8.1 Dashboards Personalizáveis em Abas (`/dashboards`)
Disponível para **Gestor**, **Coordenador**, **Imobiliária** e **Corretor (`/corretor/dashboards` — "Meu Desempenho")**:
- **Organização em abas temáticas** (Visão Geral, Funil & Conversão, Desempenho de Corretores, Financeiro & Repasses).
- **100% Personalizável (12 blocos):** Clique em **"Personalizar dashboard"** para mostrar/ocultar qualquer bloco, alternar largura (1 ou 2 colunas) e **segurar e arrastar** para reordenar conforme sua preferência (salvo automaticamente por usuário).
- **Raio-X de Desempenho dos Corretores:** Tabela e indicadores completos por corretor com quantidade de leads, pastas subidas (pré-cadastros), aprovações de crédito, visitas, reservas, vendas (VGV), SLA de resposta e atingimento de meta.

### 8.2 Metas e Gamificação (`/metas`)
- Termômetro mensal de VGV da empresa, definição de metas individuais por corretor e **Pódio Ouro / Prata / Bronze** em tempo real.

### 8.3 Relatórios em Pastas (`/gestor/relatorios`)
- Relatórios organizados por categoria (Comercial, Crédito/Repasses, Financeiro/Comissões, Pós-venda) com filtros por período e **exportação direta em CSV** (`/api/relatorios/exportar`).

### 8.4 Assistente de IA (`/gestor/ia`)
- Motor **Gemini (`gemini-2.5-flash-lite`)** com controle de franquia mensal justa (fair-use) por plano e **fallback local gratuito** caso a franquia seja atingida.
- **IA SDR:** Qualifica mensagens de clientes e gera resposta pronta para copiar/enviar no WhatsApp.
- **Leitura de Documentos:** Extrai automaticamente dados cadastrais e financeiros de textos/documentos enviados.
- **Gerador de Descrição de Imóveis:** Cria anúncios persuasivos automaticamente na tela de Imóveis Avulsos.

---

## 9. Vitrine Pública, Portais e Links Externos

Todas as páginas públicas são isoladas por `slug` da empresa:

- **Vitrine Pública (`/vitrine/[slug]`):** Catálogo online com os empreendimentos e imóveis avulsos da empresa, filtros e captura direta de leads para o CRM.
- **Anuncie seu Imóvel (`/anuncie/[slug]`):** Formulário público para proprietários cadastrarem seus imóveis para captação.
- **Comparador de Imóveis (`/comparar/[slug]`):** Página comparativa lado a lado gerada pelo Match Inteligente para enviar ao cliente no WhatsApp.
- **Feed XML para Portais (`/api/portais/xml/[slug]`):** Integração padrão compatível com ZAP Imóveis, VivaReal e OLX.
- **Landing Page Comercial (`/`):** Apresentação do NT CRM com carrossel de 14 telas, calculadora de economia e planos (incluindo Oferta Fundadores para as primeiras 10 empresas).

---

## 10. Administração, Equipes, Automação e Segurança

- **Onboarding Guiado (5 Passos):** Checklist automático no Início do Gestor guiando identidade visual, 1º empreendimento/imóvel, convite da equipe, Vitrine Pública e importação de leads.
- **Identidade Visual / White-Label (`/gestor/configuracoes/identidade`):** Personalização por empresa do nome comercial, URL da logo e cor principal aplicados dinamicamente nos painéis.
- **Usuários e Equipes:**
  - Gestor cadastra usuários, imobiliárias e correspondentes (`/gestor/usuarios`, `/gestor/correspondentes`).
  - Imobiliária gerencia a própria equipe (`/imobiliaria/equipe`).
  - **Correspondente cadastra e gerencia a própria equipe** (`/correspondente/equipe`).
- **Grupos e Permissões (`/grupos`):** Disponível para Gestor, Imobiliária e Correspondente criarem grupos customizados e escolherem exatamente o que cada membro pode acessar ou executar.
- **Workflow Configurável (`/gestor/configuracoes/workflow`):** Criação e reordenação drag-and-drop das etapas de cada Kanban, cores, prazos de SLA (em horas), perfis permitidos, campos obrigatórios e documentos obrigatórios.
- **Filas e Roleta de Leads (`/gestor/configuracoes/distribuicao`):** Distribuição automática e justa de leads novos entre corretores ativos por especificidade.
- **Plantão e PDV (`/gestor/plantao` e `/pdv/*`):** Controle de check-in de plantonistas e fila automática do Corretor da Vez.
- **Webhooks e Vencimentos (`/gestor/configuracoes/webhooks` e `/api/webhooks/leads/[token]`):** Recebimento automático de leads vindos de Meta Ads, Google Ads e formulários externos + rotina automática de vencimentos (`/api/cron/vencimentos`).
- **Integrações (`/gestor/configuracoes/integracoes`):** Configuração, automações e logs de WhatsApp (com modo simulação). Para assinatura eletrônica, o sistema oferece o módulo nativo em `/gestor/assinaturas`.
- **Planos e Cobrança SaaS (`/gestor/configuracoes/plano` e `/api/webhooks/asaas`):** Controle de limites (usuários, leads, empreendimentos, franquia de IA) e faturamento integrado.
- **Segurança & Auditoria:**
  - Isolamento multi-tenant obrigatório (`empresaId`) em todas as consultas.
  - Autenticação segura com bcrypt + **2FA TOTP** com códigos de recuperação.
  - **Bloqueio de 15 minutos** após 5 tentativas erradas de senha ou de código 2FA.
  - **Troca de senha obrigatória** (`/trocar-senha`) no primeiro acesso, quando o gestor define a senha de alguém ou quando a pessoa entra com a senha padrão de demonstração. Até trocar, nenhum painel abre.
  - Desativar um usuário (ou a empresa) **corta o acesso na hora**, mesmo de quem já estava logado.
  - Registro imutável em **Histórico** (quem alterou, campo, valor anterior, novo valor e data/hora) para toda entidade de negócio.
  - **Central de Logs & Auditoria (`/super-admin/logs` — Exclusivo Super-Admin):** reúne em uma única tela com filtros (Empresa, Usuário, Módulo, Nível `INFO/WARN/ERROR`, Período e Busca) e **exportação CSV** (`/api/logs/exportar`) todas as alterações `antes → depois`, eventos de login/2FA/segurança (com IP e dispositivo), integrações/webhooks e **captura automática de qualquer erro no servidor ou navegador** (`src/app/error.tsx`).
  - Conformidade LGPD (mascaramento de CPF, Modo Privacidade na barra superior, páginas `/privacidade` e `/termos`).

---

## 11. Registro de Evoluções (Changelog)

| Data | Versão / Commit | Principais entregas |
| :--- | :--- | :--- |
| 30/11/2026 | Fases 1 a 5 | Base completa do NT CRM (6 painéis, Workflow, Espelho, Pré-cadastro, Reserva, Repasse, Comissões, PDV, Roleta, Webhooks, 2FA, Portal do Cliente, IA e Relatórios). |
| 01/12/2026 | `8826c80` / `328fe8d` | Perfil Coordenador (29 rotas), Equipe do Correspondente, Grupos de Permissão, Central de Mensagens, Busca `Ctrl+K` + Ajuda `?`, Dashboards personalizáveis com Raio-X dos Corretores, Avaliador PDF, Assinatura Eletrônica Nativa, Upload Público de Documentos, Quadro de Chaves, Financeiro Interno, Índices, Seguros e Academia. |
| 01/12/2026 | `a927b04` | Kanban unificado Gestor ↔ Correspondente (progresso de documentos, valores e barra de resumo), Espelho de Vendas com legenda clicável, Calculadora Financeira Rápida na barra superior, Modo Privacidade LGPD e Últimos Acessos automáticos. |
| 02/12/2026 | `8ee6358` | Criação do Manual Oficial do Sistema (`MANUAL_DO_SISTEMA.md`) com atualização contínua a cada nova entrega. |
| 02/12/2026 | `898ac66` / `cfaacc1` | Deslize horizontal no Kanban (Grab-to-Scroll) e correção de cleanup no Chat ao trocar de abas. |
| 02/12/2026 | `c8c860a` / `380a3f3` | Suite completa de 3 blocos: Chat rápido direto nos cards do Kanban (inclusive Leads com pasta/reserva), alerta de docs recusados, botão "Subir pasta", atalho de pasta na Ficha do Lead, filtro de notificações + badge no Chat, Cadência D+0..D+7, Aceite Online de Proposta, Agenda Google Calendar + WhatsApp, Módulo de Locações, Onboarding 5 passos, White-Label por empresa, envio WhatsApp API/Web e Barra Mobile PWA. |
| 04/12/2026 | `fb50886` | Documentação separada Pessoa Física (PF) e Pessoa Jurídica (PJ) no CRM e no link público de upload + suporte a CNPJ/Razão Social em Leads/Pré-cadastros + Módulo Completo de Consórcios Imobiliários (Motor fiel à planilha Virtus + Lista de Cotas/Lances + Andamento Kanban nos 5 painéis). |
| 04/12/2026 | Revisão de segurança | Upload público de documentos gravado no armazenamento (e documentos antigos voltam a abrir), códigos de recuperação do 2FA corrigidos, bloqueio por tentativas, troca de senha obrigatória, sessão cortada ao desativar usuário, permissões e histórico em Locações e Consórcios, token obrigatório no webhook do Asaas, seed fora do deploy e sem apagar dados. |
| 04/12/2026 | `aa1cd14` | Criação do 8º painel exclusivo: **Painel Consórcio (`/consorcio`)** com perfil próprio `CONSORCIO`, menu dedicado (Cotas, Simulador Virtus, Kanban, Leads, Agenda, Mensagens) e Barra Mobile PWA. |
| 04/12/2026 | Atual | Painel Consórcio: cadastro de leads liberado (empreendimento opcional, lead fica com o próprio consultor), lista de empreendimentos ativos disponível, `/consorcio` incluído na proteção de rotas (volta para a página pedida após o login) e testes do perfil `CONSORCIO`. |

| 08/12/2026 | `b78a809` | Criação da **Central de Logs & Auditoria (`/super-admin/logs`)** exclusiva do Super-Admin: unifica alterações `antes → depois`, eventos de login/2FA/segurança (IP + dispositivo), captura automática de erros de servidor e navegador (`error.tsx`), integrações/webhooks e exportação CSV (`/api/logs/exportar`). |
| 09/12/2026 | `301f5f2` | **Visualizador Próprio de Documentos** no CRM (imagens com zoom e rotação 90°, PDFs embutidos, botões de baixar/abrir em nova aba e aprovar/recusar dentro do visualizador). |
| 09/12/2026 | `83bd78e` / `31269d8` | **Acesso irrestrito exclusivo ao Super-Admin** nos 8 painéis/documentos/relatórios, botão **Tirar aprovação** (`f32f59a`), remoção da trava obrigatória na etapa Aprovado (`4f20688`) e correção de build `server-only`. |
| 09/12/2026 | `91bc648` / `b02daa2` / `6797a66` | **Bloqueio de Lead Duplicado por CPF/CNPJ**, **Cadastro Completo do Cliente** (RG, órgão emissor, nacionalidade, naturalidade, mãe, cônjuge, regime de trabalho, profissão, **ocupação dinâmica obrigatória para Autônomo**, empresa, **data de admissão**, complemento e **observações**), **Dados do Cliente editáveis junto com a Documentação** no Pré-cadastro e fluxo completo para **Gestor** importar planilha e subir pastas. |
| 09/12/2026 | `b3629d5` / `097f6df` | **Obrigatoriedade completa no cadastro de Lead**, **Modal de Motivo de Recusa/Perda**, **trava na etapa Aprovado** exigindo todos os documentos aprovados e **movimentação livre do Correspondente** no Kanban. |
| 09/12/2026 | `2888101` | **Colunas do Kanban redimensionáveis e modo Sem Rolagem:** cada coluna pode ter largura e altura ajustadas arrastando as bordas/cantos (salvo automaticamente no navegador) e o modo **Sem rolagem** exibe todos os cards sem barra interna. |
| 09/12/2026 | `11e450d` | **Botão "Personalizar Kanban" direto nos quadros:** permite criar novas colunas, editar nome e cor, reordenar (esquerda/direita) e excluir colunas vazias diretamente nos quadros Kanban (disponível para Gestor em todos os quadros e Correspondente em Pré-cadastros/Repasses). |
| 09/12/2026 | `757e268` / `1c58618` / `4f7f9ea` | **Prioridade FIFO (mais antigos no topo)** em todos os Kanbans, ajuste de largura dos cards sem vazar da coluna e **máscara monetária brasileira** (`13.649,23`) ao digitar e ao carregar valores. |
| 09/12/2026 | `4a40107` / `4b467be` | **Exclusão de Leads, Pastas (Pré-cadastros) e Colunas do Kanban** exclusiva para **Gestor e Super-Admin**, com modal próprio de confirmação direto no Kanban e na ficha. |
| 09/12/2026 | `1b988dd` | **Comprovante de Aprovação de Crédito no Pré-cadastro:** card destacado no topo da pasta para anexar, visualizar (com zoom/rotação/PDF) e baixar a carta/comprovante de aprovação. |
| 09/12/2026 | `7ed247e` | **Otimização de Performance (Fase 1):** eliminação de queries N+1 em todos os 5 Kanbans (de 12–26 queries para 2 queries por carga), singleton e pool otimizado no Prisma (`max: 5`), deduplicação de sessão e marca da empresa no `AppShell` (0 queries extras), servidor Vercel em São Paulo (`gru1`) e `loading.tsx` global. |
| 09/12/2026 | `c85aaf9` | **Otimização de Performance (Fase 2):** índices compostos no PostgreSQL, cache de servidor no Workflow, carregamento sob demanda no Sino/Match e atualização otimista instantânea no Kanban e Documentos. |
| 10/12/2026 | `3eb37a5` / `4e8b274` / `dc1bd3c` / `c5568ee` | **Pop-up automático de notificações**, **responsividade completa mobile/tablet/desktop**, recarregamento automático pós-deploy, liberação do Corretor para mover pastas para **Aguardando correspondente** e destaque visual das abas. |
| 10/12/2026 | `3cd95da` | **12 campos obrigatórios exatos no cadastro de Leads** (incluindo **Tem 3 anos de carteira assinada?** e **Possui dependente(s)?**), também editáveis na ficha do Correspondente. |
| 10/12/2026 | `8143907` / `87c0b80` / `cb354c5` | **Som nas notificações em tempo real** (com controle de silenciar), **destaque visual em todas as abas**, e **alerta/toast/rolagem automática listando campos obrigatórios faltantes** nos cadastros. |
| 10/12/2026 | `557791e` | **Tipo de imóvel no cadastro do Lead:** campo **Novo / Usado / Novo e Usado (ambas as opções)** salvo no banco e exibido na ficha do lead. |
| 11/12/2026 | `4269829` / `3ac98c3` | **Comprovantes de Crédito Condicionado e Restrição/Reprovação no Pré-cadastro** (cards amarelo e vermelho no topo da pasta, igual ao de Aprovado). |
| 11/12/2026 | `3855ec7` / `81b2ecb` | **Botões diretos de Desativar/Reativar e Excluir usuário** na tabela de Usuários (`/gestor/usuarios` e equipes). |
| 14/12/2026 | `b1fae30` | **Transferência completa de Lead:** transfere também todos os pré-cadastros (pastas) e tarefas em aberto vinculados. |
| 14/12/2026 | `3e35be2` | **Cadastro dinâmico de Dependentes:** ao selecionar **Possui dependente(s)? = Sim**, abre automaticamente os campos de dados dos dependentes (Nome, Nascimento, CPF e Parentesco) com botão **+ Adicionar dependente** para incluir quantos forem necessários, tanto no Lead quanto na aba do Correspondente. |
| 14/12/2026 | `39e1cba` / `2e42058` | **Regime de bens obrigatório para Casado(a) + Dependentes obrigatórios:** ao marcar **Estado civil = Casado(a)**, abre o campo obrigatório **Regime de bens do casamento** (*Comunhão total de bens*, *Separação de bens* ou *Comunhão parcial de bens*); ao marcar **Possui dependente(s)? = Sim**, todos os campos do dependente (Nome, Data de nascimento, CPF e Parentesco) passam a ser obrigatórios tanto no Lead quanto na ficha do Correspondente. |
| 14/12/2026 | `8fa334c` | **Trava de campos obrigatórios ao mover para "Aguardando correspondente":** o sistema bloqueia o avanço da pasta no Kanban de Pré-cadastros se faltar qualquer campo obrigatório do cliente (incluindo regime de bens para casados, ocupação para autônomos e 3 anos de carteira), listando exatamente o que falta preencher. |
| 14/12/2026 | `cb5c738` | **Dados dos dependentes opcionais:** ao marcar **Possui dependente(s)? = Sim**, os campos de detalhes dos dependentes (Nome, Nascimento, CPF e Parentesco) continuam disponíveis, mas passam a ser opcionais no cadastro, na ficha do Correspondente e no avanço para **Aguardando correspondente**. |
| 15/12/2026 | `5690d94` | **Visualizador avançado de documentos:** zoom de 50% a 400% com arrastar livre (pan) e roda do mouse, navegação rápida entre documentos (**Anterior / Próximo**, setas `←` / `→`, faixa clicável e **Aprovar e próximo**), e modo **Comparar 2 docs (lado a lado)** para abrir dois documentos ao mesmo tempo. |
| 15/12/2026 | `5150996` | **Trava de saída da coluna QV:** pré-cadastros na etapa **QV** só podem ser movidos para outra coluna pelo **Correspondente**, **Gestor** ou **Super-Admin**; corretores e demais perfis ficam bloqueados de tirar o card de QV. |
| 15/12/2026 | `9dd5496` / `2958b64` / `b8305c2` | **Renomear documentos já anexados + Declaração de Cancelamento CCA:** adicionado o tipo **Declaração de Cancelamento CCA** na lista de documentos PF, e botão de editar (ícone de lápis) com selects de Categoria e Tipo para alterar qualquer documento já anexado. |
| 16/12/2026 | `44246cf` | **Funil Personalizado nos Dashboards:** novo painel visual em formato de funil na aba **Dashboards** (Gestor, Coordenador, Imobiliária e Corretor) mostrando os 6 canais de entrada (**OLX, Face, Tráfego, Leads/Listas, Indicação e Orgânico**) alimentando as 4 etapas (**Prospecção → Documentação → Aprov/Cond → Vendas**), com taxas de conversão reais vs. metas de referência (10%, 20% e 50%) e VGV em R$. |
| 16/12/2026 | `7d449b4` | **Habilitar / Desabilitar módulos e ferramentas (`/gestor/configuracoes/modulos`):** Gestor e Super-Admin podem ligar ou desligar qualquer módulo da barra superior com reflexo imediato em todos os painéis e na barra mobile, incluindo preset **Modo Enxuto**. |
| 16/12/2026 | `d3f02aa` | **Pacote de produtividade (4 recursos):** (1) **Lixeira de documentos** com soft-delete e botão **Restaurar** (exclusivo para Gestor/Super-Admin); (2) **Filtros de Período e Corretor** no Funil Personalizado dos Dashboards; (3) botão **Copiar ficha do cliente** (1 clique) na pasta de Pré-cadastro; (4) **Controle de módulos por perfil** (além do global) em Configurações → Módulos e ferramentas. |
| 16/12/2026 | `4da50c6` / `3ada851` | **Bloqueio definitivo de Pré-cadastro duplicado** (Lead, Pessoa, CPF e CNPJ mesmo após aprovação) e trava impedindo excluir Leads com pasta aprovada. |
| 17/12/2026 | `6d5b7ab` / `e241caa` | **Painel Consórcio Pro completo (inspirado no SimulaPro X):** Dashboard, Simulador Pro 3 modos com atalhos Embracon Imóvel / Consórcio Nacional Volkswagen Veículos, 4 comparativos financeiros, Tabela mês a mês + Gráfico, Oferta Tripla, Link Público com rastreio e notificação em tempo real ao abrir, Grupos e Gestão de Comissões/Estornos. |
| 17/12/2026 | `f16e7f2` | **Anexo de documentos no QV e configurável por coluna do Kanban:** novo campo `permiteAnexoEtapa` em `WorkflowSituacao` (já ativado automaticamente para **QV**), com opção **"Habilitar anexo de documentos nesta coluna"** ao criar ou editar qualquer coluna em *Personalizar Kanban*. |
| 17/12/2026 | `063f295` | **Quadros Kanban em Tempo Real (`● Ao vivo`):** todos os Kanbans (Leads, Pré-cadastros, Reservas, Repasses e Comissões) verificam automaticamente a cada 6 segundos via `/api/kanban/versao` se houve qualquer movimentação, novo card ou alteração de coluna por outro usuário e atualizam a tela sem precisar dar F5 (pausando automaticamente enquanto você arrasta um card ou usa um modal). |
| 18/12/2026 | `408ac41` | **Pacote de Produtividade & Conversão (5 melhorias):** (1) **Cobrança inteligente de documentos no WhatsApp (1 clique)** na pasta de Pré-cadastro (gera o link seguro e monta a mensagem com os documentos recusados e pendentes); (2) **Alertas visuais de SLA / pastas paradas no Kanban** (borda amarela >24h, vermelha >48h e botão no topo para filtrar somente os cards parados); (3) **Simulador MCMV / Caixa com link público rastreado** (`/proposta-financiamento/[token]`) na ficha de Leads e Pré-cadastros, com cálculo SAC × PRICE, subsídio estimado e notificação no sino quando o cliente abre; (4) **Relatório de Reunião Semanal & Fechamento do Mês** nos Dashboards com exportação em 1 clique para **PDF (Impressão)** e **Excel (CSV)**; (5) **PWA instalável no celular** (`manifest.webmanifest`, service worker e botão **Instalar App** para Android/iOS). |
| 18/12/2026 | `912b55b` / `088a52e` | **Observações na Documentação & Sino de Atualizações do Sistema:** novo campo `observacoesDocumentacao` na aba **Documentos** do Pré-cadastro (com destaque automático quando a pasta estiver em *Faltando documentação*, atalhos rápidos, notificação ao corretor e inclusão automática na mensagem de cobrança do WhatsApp) + botão de **Atualizações do Sistema** na barra superior (ao lado do sino) exibindo com data tudo o que foi acrescentado, modificado e corrigido em cada versão (inclusive histórico retroativo desde 30/11/2026). |
| 18/12/2026 | `532267c` | **Meta Individual de Pastas Subidas & Modal Festivo de Fogos na Gamificação:** novo campo `metaPastas` em `MetaComercial` (definido exclusivamente pelo **Gestor** em `/gestor/metas`), acompanhamento de progresso de pastas subidas no pódio e ranking, e modal festivo com fogos de artifício animados (*"Parabéns! Você foi promovido/promovida!"*) exibido automaticamente ao corretor na virada do mês caso não atinja a meta individual do mês anterior (com botão de prévia para o Gestor). |
| 18/12/2026 | `361f070` | **Edição Completa de Planos SaaS e Sincronização com a Página Inicial (`/`):** em `/gestor/configuracoes/plano`, o **Super-Admin** agora edita via modal o nome, descrição, valor mensal, preço riscado, limites reais de uso (**usuários, leads, empreendimentos e análises de IA/mês**, com opção *Ilimitado*) e a lista de benefícios de cada plano (além do valor de faturas), atualizando automaticamente a página inicial do site (`/`) e as empresas vinculadas ao plano. |
| 18/12/2026 | `abe9cf4` | **Envio de Múltiplos Arquivos por Vez:** habilitado `multiple` com upload em fila e progresso (`Enviando 1/N...`) nos comprovantes de Aprovação, Condicionado, Restrição/Reprovação e QV/Etapa (`ComprovanteAprovacao.tsx`) e na aba geral de Documentos (`PainelDocumentos.tsx`). |
| 18/12/2026 | `90a2b94` | **Trava para Corretores em Aprovados, Condicionados e Reprovados:** corretores ficam bloqueados no Kanban e na edição da pasta de Pré-cadastro para clientes nas etapas **Aprovado**, **Condicionado** e **Reprovado** (apenas Correspondente, Gestor e Super-Admin podem movimentar ou alterar). |
| 18/12/2026 | `c4d51ca` | **Áudio nas Mensagens & Chat Exclusivo de Erros do Sistema:** novas colunas de anexo (`anexoUrl`, `anexoNome`, `anexoTipo`) em `Mensagem` + rota segura `/api/mensagens/anexo/[id]`; gravação e reprodução de **áudio** (`MediaRecorder`) em todos os chats do CRM; e novo **Chat Exclusivo de Erros do Sistema** (ícone 🐛 na barra superior) com texto, áudio e anexagem/colagem (`Ctrl+V`) de prints de tela. |
| 18/12/2026 | `7579b1a` | **Trava em Carta de Cancelamento:** somente o **Correspondente** (e Super-Admin) pode mover pastas de Pré-cadastro para a coluna **Carta de Cancelamento**. |
| 18/12/2026 | `3e4684e` | **Botão Transferir Corretor na Ficha de Pré-cadastro:** novo botão `Transferir corretor` no topo da pasta (exclusivo para **Gestor**, **Coordenador** e **Super-Admin**), transferindo em 1 clique a pasta de pré-cadastro, o lead vinculado e as tarefas em aberto para o novo corretor (com histórico e notificação). |
| 18/12/2026 | `b424f4a` | **Botão Excluir nos Comprovantes & Ajuste Responsivo na Ficha do Corretor:** adicionado botão **Excluir** (lixeira) em `ComprovanteAprovacao.tsx` (liberado para Correspondente, Gestor e Super-Admin) e corrigido o overflow horizontal na ficha de Pré-cadastro para que **Visualizar** e **Baixar** fiquem sempre visíveis para o Corretor em notebooks. |
| 19/12/2026 | `e2726df` | **Pacote de Produtividade & Gestão SaaS (5 recursos):** (1) **Sua Fila de Hoje** no início do painel do Corretor (simulações abertas 48h, pastas pendentes e leads parados +48h com WhatsApp 1 clique); (2) **Checklist inteligente de documentos por perfil do cliente** (CLT Solteiro/Casado, Autônomo, PJ e FGTS 3+ anos); (3) **Central de Erros do Sistema (`/super-admin/erros`)** com status *Aberto / Em análise / Resolvido*, resposta direta e notificação; (4) **Painel SaaS expandido no `/super-admin`** (Trials vencendo 7d, Inadimplentes, filtros, `+14d Trial` e `Gerar fatura`); (5) **PDF timbrado em 1 clique** no Simulador MCMV/Caixa e no Simulador Pro de Consórcio. |
| 21/12/2026 | `5da6654` | **Pacote Comercial, Visitas & Integrações (5 recursos):** (1) **Resumo Comercial pronto para Grupo do WhatsApp** (1 clique) no Relatório de Reunião dos Dashboards; (2) **Filtros de Corretor e Empreendimento** direto no topo dos quadros Kanban; (3) **Termo de Visita Digital** (`TermoVisita`, assinatura na tela ou via `/visita/[token]` + comprovante PDF) na ficha do Lead; (4) **Simulador de Parcelamento da Entrada** (Sinal + Mensais + Intermediárias + Chaves) integrado ao Simulador Caixa/MCMV, WhatsApp e PDF timbrado; (5) **Testador de Webhook ("Enviar lead de teste")** e guia rápido Meta Ads/Zapier/Make/n8n em Configurações → Webhooks. |
| 22/12/2026 | `b9eaf5d` | **Cartão Digital / Link na Bio & NFC + Aniversariantes + Validade Caixa + Exportação Excel:** (1) **Aniversariantes (hoje e próximos 7 dias)** no Início com parabéns em 1 clique no WhatsApp; (2) **Alerta de Validade da Aprovação Caixa (90/180 dias)** nas pastas aprovadas; (3) **Cartão Digital / Link na Bio & NFC** (`CartaoBio`, editor em `/corretor/meu-cartao` e `/gestor/meu-cartao`, página pública `/c/[slug]`) trazendo os **12 temas** do `meuslinks-bio` + **vCard `.vcf` NFC**, **QR Code**, **Vitrine** e **formulário de captação direto no Kanban do corretor**; (4) **Exportação Excel (CSV)** de Leads (`/api/exportar/leads`) e Pré-cadastros (`/api/exportar/pre-cadastros`) para Gestor, Coordenador e Super-Admin. |
| 22/12/2026 | `c9bc8f7` | **Site / Portal de Login Exclusivo White-Label (`/entrar/[slug]`):** toda imobiliária cadastrada ganha automaticamente um portal institucional inspirado no `virtus-site` (já com o da **Virtus** em `/entrar/virtus` usando emblema/logo oficiais + dourado `#CFA456`, login discreto em modal **Área restrita** e seção **Consórcio · Parceiros Oficiais** com logos **Embracon** e **Consórcio Nacional Volkswagen**), com atalhos diretos em **Identidade Visual** e no painel **Super-Admin**. |
| 22/12/2026 | `6d505d3` | **Captação de Leads do Site direto pro CRM + Créditos do Desenvolvedor:** formulário público em `/entrar/[slug]#contato` criando cliente/lead direto no Kanban com roleta e notificações + rodapé com links **NT CRM**, **NT Labs** e **Bruno Freitas (GitHub)**. |
| 22/12/2026 | `a0c1f9e` | **Mega Pacote de 22 Melhorias (6 Ondas):** Editor do Site White-Label, Calculadora Poder de Compra, Depoimentos, Termômetro 🔥, Plantão Online/Offline, Cadência D+1..D+15, Comparador `/comparativo/[token]`, Pasta `.ZIP`, OCR IA, Rastreio `/acompanhar/[token]`, LGPD `/assinar-credito/[token]`, Assembleias/Médias de Lance/Pós-venda Consórcio, Split Comissões PDF, Ranking SLA, Web Push PWA, Checkout Asaas, Onboarding Expresso, Alertas 80/100% e Central de Métricas SaaS. |
| 23/12/2026 | `a0c1f9e`–`b804e57` | **Suite de 30 Melhorias (Ondas A–E) + Apresentação Executiva SimulaProX + Auditoria Completa (Ondas 1–5) + Ordenação FIFO nos Kanbans:** Pixel Meta/GA4, Anuncie seu imóvel, Assistente Virtual 3 passos no site, Meta Lead Ads + Lead Reativado; Etiquetas coloridas, Power Dialer, Ações em massa, Avaliação 1 clique (`/avaliar/[token]`), Busca `Ctrl+K` expandida, Grade horária semanal na Agenda; Templates de Apresentação Consórcio, Rastreio por slide, Modo Ao Vivo (Tela Cheia), Quitação & Alugar+Consórcio, Lembrete Assembleia WhatsApp, Vitrine de Cartas Contempladas (`/cartas/[slug]`); Produtividade CCA, DRE, Fluxo de Caixa 30/60/90d, ROI por canal, Medalhas e Squads; Copiloto NT (IA) em `/gestor/ia`, Status público (`/status`), Programa de Indicação (`/gestor/indicacoes`), Sidebar recolhível, White-Label público, modais padronizados e ordenação padrão por ordem de chegada nos Kanbans. |
| 31/12/2026 | Etapa 1 | **Publicação Segura, CI Automático e E2E com Senha Isolada:** `vercel-build` migrado para `scripts/vercel-build.mjs` (executa `prisma generate -> next build` primeiro e só roda `prisma migrate deploy` quando `VERCEL_ENV === "production"`, nunca em Preview nem quando o build falha); criado workflow `.github/workflows/ci.yml` com lint, typecheck, Vitest + PostgreSQL e build em PRs e `main`; suíte Playwright atualizada para usar `SEED_SENHA` / `E2E_SENHA` sem `PERMITIR_SENHA_PADRAO`. |
| 31/12/2026 | Etapa 2 | **Blindagem de Reservas, Consórcio Público e Controles de Acesso:** reservas e associados agora usam `resolverPessoaCompativel` exigindo nome igual quando há coincidência só por contato e bloqueiam cliente de outro corretor; "Tenho interesse" na simulação pública de consórcio valida o nível no servidor, grava em campos próprios (`interesseCliente*`) sem alterar proposta/status e tem rate limit; `CORRESPONDENTE` ficou somente leitura em Reservas/Contratos; `escopoLocacao` isola contratos por imobiliária (contratos sem corretor visíveis só para Gestor e Coordenador da matriz); Vitrine pública nunca reaproveita pessoa existente nem retorna `leadId`/corretor; `gerarCsv` usa `csvCelulaSegura`; Metas restritas a Gestor e Coordenador no escopo; Grupos de permissão exigem `equipe.gerenciar` e impedem auto-escalada. |
| 31/12/2026 | Etapa 3 | **Login, Sessão e Segredos:** removida a aceitação de `versaoSessao` vinda do navegador no callback JWT (troca de senha agora encerra a sessão e redireciona para `/login?senhaAlterada=1`, mantendo a troca de painel `perfilAtivo`); lista unificada de senhas proibidas em todo o sistema, recusa de senha padrão em produção e geração de senha aleatória individual na criação/reset de usuários; contadores atômicos de falhas de login e rate limit com banimento por escopo e resposta `429` sem banimento para webhooks/logs de erro; criptografia com `APP_ENCRYPTION_KEY` principal e leitura retrocompatível de `AUTH_SECRET`/`NEXTAUTH_SECRET`, falha explícita em produção sem chave e script `scripts/recriptografar-segredos.mjs` (simulação por padrão); logger do Auth.js sem dados pessoais e parada automática do polling do Kanban em `401`; rotas `/api/documentos/[id]` e `/api/mensagens/anexo/[id]` migradas para `exigirSessaoApi`; Super-Admin restrito exclusivamente à coluna `superAdmin` do banco. |
| 31/12/2026 | Etapa 4 | **Valores em Dinheiro e Datas:** parser único `parseValorMonetario` e `parsePercentual` em `src/lib/numero.ts` substituindo todos os `replace(/\./g, "")` do sistema (aceita `"1.500,50"`, `"1.500"`, `"1500.50"`, diferencia taxa decimal `"7.125"` e rejeita entradas ambíguas sem zerar silenciosamente); tabelas de preço agora interpretam datas com `inicioDoDia()` em São Paulo e mantêm vigência durante todo o último dia até 23:59:59 BRT; textos gerados de contratos, locações, assembleias, aniversariantes e competências usam fuso de São Paulo (`diaSP` / `dataExtensoSP`); resumo financeiro em `listarFinanceiro` é calculado no banco com `Decimal`, independente do limite de 120 lançamentos da listagem. |
| 31/12/2026 | Etapa 5 | **Reservas, Comissões e Rotina Diária:** `atualizarCondicao` renova `validadeAte` na mesma transação quando revoga aprovação; rotina de vencimentos e rotina diária agora rodam em blocos isolados com tratamento de erro por item, ordenação pelos mais vencidos, processamento em lotes por empresa com limite de tempo, revalidação sob `FOR UPDATE` e registro em log quando faltar `CRON_SECRET`; `moverNaTransacao` trava a linha com `SELECT ... FOR UPDATE`; `distratarVenda` usa `updateMany` condicional (`distratadaEm: null`) + `FOR UPDATE` impedindo distrato/estorno duplicado; `pagarEmLote` trava as comissões em ordem determinística antes de validar/pagar; ações em massa de leads chamam `mover()` e `transferirLead()` individualmente devolvendo resumo de sucessos e falhas; transferência de pasta valida destino via `listarCorretores` e atualiza `imobiliariaId` do lead; coordenador da matriz preserva `imobiliariaId` ao editar corretor; webhook de leads usa `pg_advisory_xact_lock`, trava a fila da roleta (`FOR UPDATE`), registra `Historico` e não trata venda concluída como lead ativo. |
| 31/12/2026 | Etapa 6 | **Consórcio e Financiamento:** apresentação pública e PDF de consórcio leem exclusivamente do motor (`motor-pro.ts`) e exibem `desembolsoInicial` (lance próprio / ágio + transferência) em vez de "Entrada R\$ 0,00" fixo; grupos estruturados e cartas contempladas com prazos diferentes agora são simulados separadamente e somados mês a mês (sem descontar embutido em `ESTRUTURADA + SORTEIO`); "CET" renomeado para "Taxa média ao ano" (sem comparar com juros compostos de financiamento); prazos restantes < 12 meses são rejeitados e saldos residuais geram alerta; corrigida coluna "Sem INCC" no modo `CONTEMPLADO`; unificados os dois simuladores MCMV no `motor-mcmv.ts` com tabela centralizada (`vigencia`/`fonte`) e curva contínua de subsídio (eliminando o degrau R\$ 3.200 × R\$ 3.201); validação e persistência de `planoEntrada` na `SimulacaoFinanciamento` (migração aditiva `20261231200000_etapa6_simulacao_plano_entrada`); estorno de comissão de consórcio só quando já paga; aviso legal de simulação + alertas de enquadramento incluídos em página, PDF e WhatsApp. |
| 31/12/2026 | Etapa 7 | **Telas do Dia a Dia:** validade da aprovação Caixa (90 dias) agora usa a data real de entrada na etapa aprovada pelo `Historico` (exibindo "data não confirmada no histórico" quando ausente); "dias parado" no Kanban conta a partir da última mudança de situação (`ultimasMudancasSituacao`) nos 5 quadros; chat carrega as mensagens mais recentes com paginação `"Carregar mensagens anteriores"`, limpa imediatamente ao trocar de conversa e descarta respostas atrasadas; templates de WhatsApp enviam mensagem limpa ao cliente (sem `[Template: ...]`), registram o nome do modelo separadamente no histórico e oferecem fallback clicável se o popup for bloqueado; busca de CEP só dispara quando o CEP muda e nunca sobrescreve campos já preenchidos com vazio; utilitário `executarAcaoSegura` trata quedas de conexão mantendo os dados digitados em Lead, Pré-cadastro, Reserva, Kanban, Chat e Portal; abas com formulários permanecem montadas (`forceMount`); assinatura pública mobile passou a usar `CanvasAssinatura` com ajuste de escala; removidos depoimentos e KPIs inventados quando não cadastrados pela empresa; Kanban ganhou paginação `"Carregar mais"` + aviso `"Mostrando X de N"`, busca no servidor, soma financeira calculada no banco e filtro `Empreendimento` corrigido; exclusões críticas protegidas por `DialogoConfirmacao` exibindo erros devolvidos; mensagens de erro em `identidade.ts` e `whatsapp-envio.ts` padronizadas com `ErroNegocio`; removidas promessas sem tela (boletos simulados, cronograma de obra e envio externo de contrato na reserva) do Portal, Integrações e Manual. |
| 31/12/2026 | Etapa 8 | **LGPD e Links Públicos:** exclusão de Lead, Pré-cadastro e Empresa agora coleta todas as URLs de storage antes da transação, remove arquivos após commit registrando falhas para reprocessamento e só apaga `Pessoa` quando não restam outros vínculos; anonimização LGPD (`anonimizarPessoaDoLead`) opera por `Pessoa` cobrindo todos os leads/pastas do titular e todas as tabelas (`AnaliseIA`, `WebhookLog`, `IntegracaoLog`, `Notificacao`, `SimulacaoFinanciamento`, `ComparadorProposta`, `PesquisaAtendimento`, `TermoVisita`, `AssinaturaDocumento`, `Documento`, `Mensagem`, `Historico`), registrando conclusão apenas se tudo tiver êxito; rotina diária ganhou expurgo configurável (`DIAS_RETENCAO_LOGS`, padrão 90 dias) e `sanitizarTextoLog` mascara CPFs; CPF mascarado no servidor em `ListaLeads` e `NovaReserva`; migração aditiva `20261231210000_etapa8_validade_links_publicos` adiciona `expiraEm`/`revogadoEm` nos links públicos (financiamento, comparador, consórcio e proposta) e remove PII não exibido (`rendaFamiliar`, telefone/e-mail); aceite online recusa propostas vencidas/inativas e aplica `escopoReserva`; autorização de crédito gera novo link quando o anterior vence; `obterDocumentoPorToken` mascara CPF e restringe o conteúdo após assinatura; chamadas Gemini usam cabeçalho `x-goog-api-key` e `Copiloto NT` não envia nomes de clientes; desativar ou excluir usuário tira seu `CartaoBio` público do ar. |
| 31/12/2026 | Etapa 9 | **Desempenho e Índices:** polling do sino ajustado para 50s (pausado com aba oculta e sem sobreposição), `Chat` agora busca apenas mensagens novas via `depoisDe` e `QuadroKanban` evita requisições simultâneas e sincroniza a versão local após movimentações; `/api/kanban/versao` considera apenas histórico e contagens das entidades ligadas ao quadro aberto; `resumoGerencial`, `listarEmpreendimentos` e `obterDashboardsExecutivos` migrados para `count`/`groupBy`/`aggregate` no PostgreSQL (eliminando N+1 de unidades e scans completos, com suporte a filtro de período); migração aditiva `20261231220000_etapa9_indices_desempenho` cria 9 novos índices em `Lead`, `PreCadastro`, `Reserva` e `Interacao` preservando o índice único parcial `Reserva_unidade_ativa_unica` (verificado por teste em `pg_indexes`) e sincroniza índices SQL-only no `schema.prisma`; `importarLeadsCsv` e `definirPrecos` processam em blocos de 40 linhas com idempotência no reenvio da mesma planilha. |
| 31/12/2026 | Etapa 10 | **Cobrança SaaS e Documentação:** webhook `/api/webhooks/asaas` tornado idempotente com transição atômica `updateMany` (`count === 1`) impedindo reaplicação de plano antigo ou duplicação de crédito de indicação, ignorando `PAYMENT_OVERDUE` em fatura já paga, respeitando tolerância de 7 dias antes de bloquear por inadimplência e tratando estorno/chargeback (`PAYMENT_REFUNDED`/`PAYMENT_CHARGEBACK_REQUESTED`); `alterarPlanoEmpresa` cancela cobranças anteriores em aberto (no banco e best-effort no Asaas) mantendo no máximo uma troca de plano em aberto; `asaas.ts` falha com erro explícito em produção quando falta `ASAAS_BASE_URL` (jamais cai em sandbox) e o webhook registra log de erro quando falta `ASAAS_WEBHOOK_TOKEN`; `.env.example`, `README.md`, `CLAUDE.md` e `ESTADO-DO-PROJETO.md` atualizados para refletir os 8 perfis e as variáveis reais do sistema. |
