# NT CRM — Estado do projeto

Última atualização: **31/12/2026**

| | |
|---|---|
| **Fase atual** | 5 fases + 8 painéis + Etapas 1 a 10 de auditoria e endurecimento concluídas localmente (prontas para revisão e merge) |
| **Site** | https://nt-crm-eight.vercel.app |
| **Código** | https://github.com/BTFreitass/NT-CRM |

---

## ✅ Arquitetura atual (8 painéis + Super-Admin)

1. **Gestor (`/gestor`)** — gestão completa, cadastros, workflow, metas/gamificação, dashboards executivos, relatórios, financeiro interno, assinatura eletrônica nativa, IA e configurações SaaS.
2. **Coordenador (`/coordenador`)** — gestão comercial da equipe, metas, leads, pastas, reservas e dashboards no seu escopo.
3. **Imobiliária (`/imobiliaria`)** — equipe, leads, pastas, reservas, locações e comissões isoladas à própria imobiliária.
4. **Corretor (`/corretor`)** — leads, pastas, reservas, agenda, simulador MCMV, cartão digital/NFC e metas individuais.
5. **Correspondente (`/correspondente`)** — fila de análise de crédito, parecer, repasses, equipe e simulador (somente leitura em reservas/contratos).
6. **Consórcio (`/consorcio`)** — Simulador Pro (Novo, Contemplado e Estruturada), apresentação pública executiva e PDF, grupos, cotas, assembleias, vitrine de cartas contempladas e comissões de consórcio.
7. **Ponto de Venda (`/pdv`)** — recepção de plantão, corretor da vez e espelho de vendas.
8. **Portal do Cliente (`/cliente`)** — unidades adquiridas, documentos da compra, pesquisas NPS e chamados de assistência técnica (promessas de boletos simulados e cronograma de obra removidas até aprovação de telas dedicadas).
9. **Super-Admin (`/super-admin`)** — gestão multi-empresa SaaS, planos/limites editáveis, central de erros e auditoria global (`/super-admin/logs`).

---

## ✅ Plano de Correções (Etapas 1 a 10)

- **Etapa 1:** Build seguro (`scripts/vercel-build.mjs`, sem migrar em Preview), CI no GitHub Actions (`.github/workflows/ci.yml`), E2E sem senha hardcoded.
- **Etapa 2:** Isolamento de pessoas/reservas, "Tenho interesse" em campos próprios, `CORRESPONDENTE` somente leitura em reservas/contratos, escopo em locações, vitrine pública segura, CSV anti-injeção e permissões em Metas/Grupos.
- **Etapa 3:** Sessão sem `versaoSessao` do cliente, lista unificada de senhas proibidas + senhas aleatórias individuais, rate limit atômico por escopo, `APP_ENCRYPTION_KEY` com fallback e script de recriptografia, `exigirSessaoApi` nos anexos e `superAdmin` exclusivamente do banco.
- **Etapa 4:** Parser monetário/percentual único (`src/lib/numero.ts`), datas/vigências em `America/Sao_Paulo`, e resumo financeiro calculado no banco com `Decimal`.
- **Etapa 5:** Concorrência com `SELECT ... FOR UPDATE` e `pg_advisory_xact_lock`, distrato e pagamento em lote atômicos, rotina diária isolada por item/empresa com limite de tempo, ações em massa individuais e transferências validadas.
- **Etapa 6:** Motor unificado de Consórcio Pro (sem divergência tela/pública/PDF, "Taxa média ao ano", `desembolsoInicial`, simulação separada de grupos) e Simulador MCMV unificado sem degrau de subsídio + `planoEntrada` persistido.
- **Etapa 7:** Validade Caixa pelo `Historico`, "dias parado" pela última mudança de situação, chat paginado mais recente primeiro sem vazamento entre conversas, WhatsApp limpo, CEP sem apagar campos, `executarAcaoSegura`, abas montadas, `CanvasAssinatura` mobile, remoção de números inventados, paginação/soma no Kanban, `DialogoConfirmacao` nas exclusões e remoção de promessas sem tela.
- **Etapa 8:** Limpeza de storage pós-commit com log de falhas, anonimização LGPD completa por `Pessoa`, expurgo configurável de logs + máscara de CPF, CPF mascarado no servidor nas listas, validade/revogação de links públicos sem PII excedente, aceite de proposta validado, Gemini via header `x-goog-api-key` sem nomes de clientes, e baixa do `CartaoBio` ao desativar/excluir usuário.
- **Etapa 9:** Polling otimizado (sino 50s, chat incremental, kanban sem sobreposição e filtro de versão por entidade), dashboards/relatórios/empreendimentos agregados no banco, 9 novos índices (preservando `Reserva_unidade_ativa_unica`), e importação CSV/preços em blocos de 40 linhas com idempotência.
- **Etapa 10:** Webhook Asaas idempotente (`updateMany` condicionado, ignora vencimento atrasado em fatura paga, trata estorno/chargeback), no máximo uma troca de plano em aberto respeitando tolerância de 7 dias, `ASAAS_BASE_URL` obrigatória em produção e documentação sincronizada.

---

## ⚠️ Itens que dependem de decisão / ação na Vercel

1. Configurar `APP_ENCRYPTION_KEY`, `ASAAS_BASE_URL`, `ASAAS_WEBHOOK_TOKEN`, `CRON_SECRET` e chaves `VAPID_*` na Vercel antes da publicação.
2. Confirmar prazos de retenção LGPD (contratos, documentos e logs) e prazo de corte para links públicos antigos.
3. Escolher o modelo de mensalidade recorrente SaaS (Assinatura Asaas ou faturas geradas pela rotina diária) — mantendo a Virtus protegida contra bloqueio automático.
4. Confirmar com fontes oficiais as faixas/taxas atuais da Caixa (MCMV) e regras da Embracon/VW.
