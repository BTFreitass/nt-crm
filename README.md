# NT CRM

CRM imobiliário e de consórcios multi-empresa (SaaS) com **8 painéis** sobre uma única base:
**Gestor, Coordenador, Imobiliária, Corretor, Correspondente (CCA), Consórcio, Ponto de Venda (PDV) e Portal do Cliente**, além do painel **Super-Admin** (`/super-admin`).

- Arquitetura, regras e convenções: [`CLAUDE.md`](./CLAUDE.md)
- Estado atual do projeto: [`ESTADO-DO-PROJETO.md`](./ESTADO-DO-PROJETO.md)
- Manual funcional completo e histórico de versões: [`MANUAL_DO_SISTEMA.md`](./MANUAL_DO_SISTEMA.md)
- Produção: https://nt-crm-eight.vercel.app
- Stack: Next.js 16 · TypeScript · Tailwind + shadcn/ui · Prisma 7 + PostgreSQL · Auth.js v5 · Vitest · Playwright

## Principais módulos

| Módulo | Onde |
|---|---|
| Login, 2FA TOTP, recuperar senha, escolher painel, trocar senha | `/login`, `/escolher-painel`, `…/meus-dados` |
| Workflow configurável (situações, cores, ordem, prazos, anexos e bloqueios) | Gestor → Configurações → Workflow |
| Empreendimentos, etapas, blocos/quadras, unidades em lote e Espelho de Vendas | Gestor → Cadastros / Disponibilidade |
| Leads: lista com filtros, Kanban em tempo real paginado, importação CSV em blocos | Leads (Gestor, Coordenador, Imobiliária, Corretor, Consórcio) |
| Pré-cadastro / análise de crédito (documentos, parecer, chat, link público de envio e autorização LGPD) | Pré-cadastros |
| Reservas (trava única no banco), propostas públicas com validade e contratos por modelo | Disponibilidade → Reservas |
| Assinatura Eletrônica Nativa (SHA-256 + IP + canvas responsivo) | `/gestor/assinaturas` e `/assinar/[token]` |
| Repasses em Kanban, Comissões (regras, NF, lote, distrato e cessão) | Repasses e Comissões |
| Painel de Consórcio (Simulador Pro 3 modos, Apresentação executiva, PDF, Grupos, Cotas e Vitrine de Cartas) | `/consorcio/*` |
| Simulador MCMV/Caixa unificado (SAC × PRICE + plano de entrada + link público) | Simulador |
| Central de Mensagens (chat 1-para-1 e por registro com áudio/imagem e paginação) | Mensagens |
| PDV (recepção do estande, plantão, corretor da vez) e Roleta de Distribuição | `/pdv/*` e Configurações → Distribuição |
| Portal do Cliente (unidades, documentos da compra, pesquisas NPS e chamados de assistência) | `/cliente/*` |
| Portal White-Label (`/entrar/[slug]`), Vitrine (`/vitrine/[slug]`) e Cartão Digital/NFC (`/c/[slug]`) | Configurações → Identidade / Meu Cartão |
| Dashboards executivos, Relatórios gerenciais, Copiloto NT (IA) e Central de Logs | Gestor → Dashboards / Relatórios / IA · `/super-admin/logs` |
| Planos SaaS, Asaas (webhook idempotente), Webhooks de leads e Rotina Diária | Configurações → Plano / Webhooks · `/api/cron/vencimentos` |

## Rodar localmente

Requisitos: Node.js 22+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env          # preencha DATABASE_URL, DATABASE_URL_TEST, AUTH_SECRET e APP_ENCRYPTION_KEY
npx prisma migrate deploy
npm run db:seed               # cria os dados de demonstração (somente em banco vazio e fora de produção)
npm run dev                   # http://localhost:3000
```

`npm run db:seed:recriar` apaga tudo e recria os dados de demonstração (bloqueado em produção e em qualquer banco com usuários reais).

## Usuários de demonstração (somente desenvolvimento local)

Defina `SEED_SENHA` no `.env` local (o seed é bloqueado em produção). Em produção, `PERMITIR_SENHA_PADRAO` é sempre ignorado e senhas padrão são bloqueadas. Para os testes automatizados E2E locais, use `E2E_SENHA` / `SEED_SENHA`.

| E-mail | Perfil |
|---|---|
| `superadmin@ntcrm.com.br` | **Super-Admin** — acesso a `/super-admin` e todos os 8 painéis |
| `gestor@ntcrm.com.br` | Gestor + Corretor |
| `imobiliaria@ntcrm.com.br` | Imobiliária |
| `corretor1@ntcrm.com.br`, `corretor2@ntcrm.com.br` | Corretor |
| `pdv@ntcrm.com.br` | Ponto de Venda |
| `correspondente@ntcrm.com.br` | Correspondente (CCA) |
| `cliente@ntcrm.com.br` | Portal do Cliente |

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | Desenvolvimento, build e servidor de produção |
| `npm run lint` / `typecheck` | ESLint e TypeScript |
| `npm test` | Vitest (regras de negócio, segurança, concorrência e LGPD contra `DATABASE_URL_TEST`) |
| `npm run test:e2e` | Playwright (requer `npm run build` e banco local isolado com seed) |
| `npm run db:migrate` / `db:deploy` / `db:seed` | Migrations (dev / produção) e seed |
| `node scripts/recriptografar-segredos.mjs` | Migra segredos no banco para `APP_ENCRYPTION_KEY` (simulação por padrão; `--aplicar` grava) |

## Deploy (Vercel + Supabase)

O build na Vercel executa `scripts/vercel-build.mjs`: roda `prisma generate` e `next build` primeiro e **somente** aplica `prisma migrate deploy` quando `VERCEL_ENV === "production"` e o build teve sucesso (nunca roda migration em Preview).
Os documentos são armazenados no Supabase Storage (bucket privado `documentos`) usando `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`; sem essas variáveis em desenvolvimento ficam em `.uploads/`. Consulte `.env.example` para a lista completa de variáveis.
