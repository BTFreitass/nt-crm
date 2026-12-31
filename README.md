# NT CRM

CRM imobiliário com 6 painéis sobre uma única base: **Gestor, Imobiliária, Corretor,
Correspondente, Ponto de Venda e Portal do Cliente**. Multi-empresa (SaaS) desde o início.
Contexto completo, regras de arquitetura e roadmap em [`CLAUDE.md`](./CLAUDE.md).

**Em que fase está e o que falta fazer:** [`ESTADO-DO-PROJETO.md`](./ESTADO-DO-PROJETO.md).

- Produção: https://nt-crm-eight.vercel.app (deploy automático a cada merge no `main`)
- Stack: Next.js 16 · TypeScript · Tailwind + shadcn/ui · Prisma 7 + PostgreSQL · Auth.js v5 · Vitest · Playwright

## O que existe (Fases 1, 2 e 3)

| Módulo | Onde |
|---|---|
| Login, recuperar senha, escolher painel, trocar senha | `/login`, `/escolher-painel`, `…/meus-dados` |
| Workflow configurável (situações, cores, ordem, prazos, campos obrigatórios) | Gestor → Configurações → Workflow |
| Empreendimentos, etapas, blocos/quadras, unidades em lote, bloqueio | Gestor → Cadastros → Empreendimentos |
| Espelho de vendas com filtros, totais e impressão | Disponibilidade (todos os painéis) |
| Leads: lista com filtros, kanban, cadastro (ViaCEP, deduplicação), ficha | Leads (Gestor, Imobiliária, Corretor) |
| Interações, tarefas/visitas, histórico, transferência, perda com motivo, score | Ficha do lead |
| Agenda dia/semana/mês | Agenda |
| Início com contadores, ranking de corretores, calculadora PRICE/SAC | Início |
| Usuários e imobiliárias / equipe da imobiliária | Gestor → Cadastros, Imobiliária → Equipe |
| Busca global (Alt+G), notificações, tema claro/escuro | Barra superior |
| Tabelas de preço (vigência, séries, preço em lote, reajuste) | Gestor → Venda → Tabelas de preço; consulta em Disponibilidade |
| Pré-cadastro / análise de crédito (documentos, parecer, kanban) | Pré-cadastros; criado pela ficha do lead |
| Reserva a partir da unidade (assistente, aprovação, parcelas, documentos) | Espelho → Iniciar reserva; Reservas |
| Contratos por modelo (variáveis, impressão, assinatura) | Ficha da reserva → Contratos; Gestor → Venda → Modelos de contrato |
| Funil de vendas (período, origem, corretor, VGV) | Leads → Funil de vendas |
| Workflow de pré-cadastro e reserva (perfis, campos e documentos obrigatórios) | Gestor → Configurações → Workflow |
| Painel do correspondente: fila de análise, taxa de aprovação, recursos a receber | Correspondente → Início |
| Chat por pré-cadastro e por repasse (com notificações) | Fichas de pré-cadastro e repasse |
| Repasse em kanban (banco, contrato, valores, assinatura, registro, liberação) | Repasses (Gestor, Imobiliária, Corretor, Correspondente) |
| Simulador de financiamento (PRICE/SAC, renda, FGTS, subsídio) | Correspondente/Corretor → Simulador |
| Regras de comissão (geral, por empreendimento, imobiliária ou corretor) | Gestor → Pós-venda → Comissões → Regras |
| Comissões geradas na venda, nota fiscal, pagamento em lote, estorno | Comissões (Gestor, Imobiliária, Corretor) |
| Distrato (multa, devolução, estorno de comissões) e cessão de direitos | Ficha da reserva → Pós-venda |
| Cadastro de correspondentes e bancos | Gestor → Cadastros → Correspondentes |

## Rodar localmente

Requisitos: Node.js 22+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env          # preencha DATABASE_URL, DATABASE_URL_TEST e AUTH_SECRET
npx prisma migrate deploy
npm run db:seed               # cria os dados de demonstração (só se o banco estiver vazio)
npm run dev                   # http://localhost:3000
```

`npm run db:seed:recriar` apaga tudo e recria os dados de demonstração (bloqueado em produção e em qualquer banco com usuários reais).

## Usuários de demonstração (somente desenvolvimento local)

Defina `SEED_SENHA` no `.env` local (o seed é bloqueado em produção). Em produção, `PERMITIR_SENHA_PADRAO` é sempre ignorado e senhas padrão exigem troca imediata no primeiro acesso. Para os testes automatizados locais no navegador, `PERMITIR_SENHA_PADRAO=1` é definido apenas no `playwright.config.ts`.

| E-mail | Perfil |
|---|---|
| superadmin@ntcrm.com.br | **Super-Admin (dono do SaaS)** — entra direto em `/super-admin` |
| gestor@ntcrm.com.br | Gestor + Corretor (escolhe o painel da empresa) |
| imobiliaria@ntcrm.com.br | Imobiliária (NT Imóveis) |
| corretor1@ntcrm.com.br, corretor2@ntcrm.com.br | Corretor |
| pdv@ntcrm.com.br | Ponto de Venda |
| correspondente@ntcrm.com.br | Correspondente |
| cliente@ntcrm.com.br | Portal do Cliente |
| gestor@exemplo.com.br | Gestor de outra empresa (prova o isolamento) |

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | Desenvolvimento, build e servidor de produção |
| `npm run lint` / `typecheck` | ESLint e TypeScript |
| `npm test` | Vitest (regras de negócio e escopo, contra o banco `DATABASE_URL_TEST`) |
| `npm run test:e2e` | Playwright (requer `npm run build` e banco com seed) |
| `npm run db:migrate` / `db:deploy` / `db:seed` | Migrations (dev / produção) e seed |

## Deploy (Vercel + Supabase)

O projeto `nt-crm` na Vercel usa a integração Supabase (região São Paulo). O script
`vercel-build` aplica as migrations e faz o build. O seed **não** roda no deploy; em banco existente ele só completa padrões e nunca apaga dados.
O banco é lido de `DATABASE_URL` ou das variáveis da integração (`POSTGRES_URL`,
`POSTGRES_URL_NON_POOLING`); a chave de sessão vem de `AUTH_SECRET` ou é derivada do
segredo do Supabase. Os documentos vão para o Supabase Storage (bucket privado
`documentos`, criado automaticamente) usando `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`;
sem essas variáveis (desenvolvimento) ficam na pasta local `.uploads/`.
