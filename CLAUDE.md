# NT CRM — CRM Imobiliário · contexto do projeto

Sistema web de CRM imobiliário e de consórcios multi-empresa (SaaS). Uma única aplicação e um único banco, com **8 painéis**
que são o mesmo sistema visto por perfis diferentes (além do painel **Super-Admin** em `/super-admin`):

- `GESTOR`: administração total da empresa (cadastros, workflow, aprovações, comissões, relatórios, financeiro e configurações)
- `COORDENADOR`: coordenação comercial, metas, equipe e acompanhamento operacional no escopo configurado
- `IMOBILIARIA`: gerente de uma imobiliária parceira; vê só os dados dos seus corretores
- `CORRETOR`: vê só os próprios leads, pré-cadastros, reservas e comissões
- `CORRESPONDENTE`: análise de crédito (pré-cadastros) e repasse dos casos enviados a ele (somente leitura em reservas/contratos)
- `CONSORCIO`: simulador Pro (3 modos), apresentações públicas/PDF, grupos, cotas, assembleias, comissões de consórcio e leads próprios
- `PDV`: recepção do estande; cadastra visitantes e distribui ao corretor da vez
- `CLIENTE`: portal do comprador (unidades, documentos da compra, pesquisas NPS e chamados de assistência técnica)

Ciclo de negócio: Lead -> Atendimento -> Pré-cadastro (crédito) -> Reserva -> Contrato/Venda
-> Comissão -> Repasse -> Pós-venda. Um usuário pode ter mais de um perfil; ao logar
com mais de um, escolhe o painel.

## Stack (não trocar sem perguntar)

- Next.js 16 (App Router, Server Components, Server Actions) + TypeScript strict
  (decisão do dono em 30/11/2026: 16 em vez de 15)
- Tailwind CSS + shadcn/ui; ícones lucide-react; tema claro/escuro
- PostgreSQL (Supabase ou Neon) + Prisma ORM; migrations versionadas
- Auth.js v5 (credentials com bcrypt; 2FA TOTP na Fase 4)
- Zod para validação (mesmo schema no form e na server action)
- React Hook Form, TanStack Table (listas), dnd-kit (kanbans), Recharts (gráficos)
- Arquivos: S3 compatível (Supabase Storage) via URLs assinadas
- Testes: Vitest (regras de negócio) + Playwright (fluxos principais)
- Deploy: Vercel. Idioma da interface: pt-BR. Moeda BRL, datas dd/mm/aaaa, fuso America/Sao_Paulo

## Multi-empresa (SaaS) — decisão de 30/11/2026

No começo só a imobiliária do dono usa, mas o NT CRM será vendido por mensalidade a outras
imobiliárias, incorporadoras e correspondentes. Por isso:
- Existe o modelo Empresa (tenant: nome, slug, tipo, plano, ativa).
- TODA tabela de negócio tem empresaId, e lib/scope.ts SEMPRE inclui empresaId no where,
  além do filtro por perfil. Nenhum dado cruza empresas.
- Unicidades de negócio (CPF da pessoa, CNPJ, número da unidade etc.) são por empresa.
- Usuario.email é único global (login), e o usuário pertence a uma empresa.

## Marca

Nome: NT CRM. Logo: o símbolo NT do site ntlabs.dev.br + a palavra "CRM" em vermelho (sem o texto "NT", pedido do dono). Cor principal
vermelho #e3261c (token --primary). Todo uso da marca passa por src/components/shared/Logo.tsx;
arquivo em public/brand/nt-logo.svg e ícone em src/app/icon.svg.

## Estrutura de pastas

```
src/
  app/
    (auth)/login, (auth)/escolher-painel
    gestor/... imobiliaria/... corretor/... correspondente/... pdv/... cliente/...
    api/            (webhooks e integrações apenas)
  modules/          <- regras de negócio por domínio, sem React
    leads/ precadastros/ reservas/ unidades/ comissoes/ repasses/ workflow/ auth/
      *.service.ts  *.schema.ts (zod)  *.policy.ts (permissões)  *.test.ts
  components/ui     <- shadcn
  components/shared <- Kanban, DataTable, Timeline, EspelhoVendas, StatusBadge, MoneyInput
  lib/              (prisma.ts, auth.ts, scope.ts, format.ts, storage.ts)
prisma/schema.prisma, prisma/seed.ts
```

## Regras de arquitetura

1. Toda leitura/escrita passa por modules/*/*.service.ts. Páginas e actions nunca
   chamam prisma direto.
2. Escopo de dados obrigatório: lib/scope.ts gera o `where` conforme o perfil ativo
   (CORRETOR: corretorId = eu; IMOBILIARIA: imobiliariaId = minha; CORRESPONDENTE:
   correspondenteId = minha empresa; GESTOR: tudo). Nenhuma query sem escopo.
3. Permissões por ação em *.policy.ts (ex.: podeAprovarReserva(usuario, reserva)).
4. Toda mudança em entidades de negócio grava em Historico (entidade, id, campo,
   antes, depois, usuarioId, data) dentro da mesma transação.
5. Situações de processo NÃO são enum fixo: vêm de WorkflowSituacao (processo, nome,
   cor, ordem, prazoHoras, finaliza, cancela). Kanbans são gerados a partir dela.
6. Mudar de situação = workflow.service.mover(entidade, id, situacaoId), que valida
   regras (campos/documentos obrigatórios), grava histórico e dispara ações.
7. Unidade só pode ter UMA reserva ativa. Garantir com transação + lock
   (SELECT ... FOR UPDATE) ao criar reserva. Situação da unidade deriva da reserva.
8. Dinheiro em Decimal(14,2), nunca float. CPF/CNPJ validados e armazenados só dígitos;
   mascarar CPF nas listas (LGPD).
9. Server Actions retornam { ok: true, data } | { ok: false, erro } e nunca lançam para a UI.
10. Componentes reutilizáveis antes de telas: Kanban, DataTable com filtros na URL,
    Timeline de atividades, EspelhoVendas.

## Modelo de dados (base; expandir por fase)

```
enum Perfil { GESTOR COORDENADOR IMOBILIARIA CORRETOR CORRESPONDENTE CONSORCIO PDV CLIENTE }
enum Processo { LEAD PRECADASTRO RESERVA COMISSAO REPASSE ATENDIMENTO ASSISTENCIA }
enum TipoInteracao { ANOTACAO WHATSAPP LIGACAO EMAIL VISITA SMS TAREFA }

Usuario(id, nome, email unique, senhaHash, telefone, creci?, ativo, totpSecret?,
  imobiliariaId?, correspondenteId?, pessoaId? [p/ CLIENTE], criadoEm)
UsuarioPerfil(usuarioId, perfil) @@unique
Imobiliaria(id, razaoSocial, nomeFantasia, cnpj unique, creci, email, telefone, ativa)
Correspondente(id, razaoSocial, cnpj unique, bancos String[], ativo)
Empreendimento(id, nome, cidade, uf, endereco, statusObra, percentualObra, previsaoEntrega,
  descricao, capaUrl, ativo)
EmpreendimentoImobiliaria(empreendimentoId, imobiliariaId)
EmpreendimentoCorrespondente(empreendimentoId, correspondenteId)
Etapa(id, empreendimentoId, nome, ordem)
Bloco(id, etapaId, nome, ordem)  -- bloco ou quadra
Unidade(id, blocoId, numero, tipologia, andar?, areaPrivativa, areaTotal, areaTerreno?,
  fracaoIdeal?, situacao[DISPONIVEL|RESERVADA|VENDIDA|BLOQUEADA|EM_PROCESSO],
  motivoBloqueio?) @@unique([blocoId, numero])
TabelaPreco(id, empreendimentoId, nome, vigenciaInicio, vigenciaFim?, ativa)
TabelaPrecoItem(tabelaId, unidadeId, valor Decimal)
TabelaPrecoSerie(id, tabelaId, tipo[SINAL|MENSAL|INTERMEDIARIA|FINANCIAMENTO|CHAVES],
  percentual?, parcelas, indexador?)
Pessoa(id, nome, cpf? unique, email, telefone, nascimento?, estadoCivil?, profissao?,
  rendaFamiliar Decimal?, cep, endereco, numero, bairro, cidade, uf, criadoEm)
Lead(id, pessoaId, empreendimentoId?, corretorId?, imobiliariaId?, situacaoId, origem,
  midia?, pdv?, score Int, tags String[], vencimentoEm?, motivoPerda?, criadoEm)
Interacao(id, leadId?, reservaId?, tipo TipoInteracao, texto, anexoUrl?, usuarioId, criadoEm)
Tarefa(id, leadId?, reservaId?, titulo, dataHora, prioridade, concluida, responsavelId)
PreCadastro(id, pessoaId, leadId?, empreendimentoId, corretorId, correspondenteId?,
  situacaoId, rendaComprovada, fgts, valorAvaliacao?, valorFinanciamento?, subsidio?,
  parecer?, criadoEm)
Reserva(id, unidadeId, pessoaId, leadId?, preCadastroId?, corretorId, imobiliariaId?,
  tabelaPrecoId, situacaoId, valorTotal Decimal, validadeAte, aprovada Bool,
  contratoAssinado Bool, criadoEm)
ReservaAssociado(reservaId, pessoaId, tipo[CONJUGE|COMPOSITOR_RENDA|COCOMPRADOR])
ReservaParcela(id, reservaId, serie, numero, vencimento, valor Decimal)
Documento(id, entidade, entidadeId, tipo, nomeArquivo, url, status[PENDENTE|OK|RECUSADO],
  enviadoPorId, criadoEm)
Mensagem(id, entidade, entidadeId, autorId, texto, criadoEm)
WorkflowSituacao(id, processo, nome, cor, ordem, prazoHoras?, finaliza, cancela,
  camposObrigatorios String[], documentosObrigatorios String[])
Historico(id, entidade, entidadeId, campo, antes?, depois?, usuarioId, criadoEm)
Notificacao(id, usuarioId, titulo, texto, link?, lida, criadoEm)

(Fases seguintes: Comissao, ComissaoRegra, Repasse, Contrato, Atendimento, Assistencia,
FilaDistribuicao, Campanha, Banner, Comunicado.)
```

## Fases

1. Base comercial (MVP): auth + perfis, cadastros de empreendimento/etapa/bloco/unidade,
   espelho de vendas, leads (lista, kanban, ficha, interações, tarefas, agenda),
   dashboard do corretor, workflow básico, histórico.
2. Venda: tabelas de preço, pré-cadastro, reserva (wizard a partir da unidade, aprovação,
   condição de pagamento, documentos), contratos por modelo, painéis IMOBILIARIA e
   GESTOR com funil de vendas.
3. Crédito e comissão: painel CORRESPONDENTE (fila, parecer, chat), repasse em kanban,
   regras e pagamento de comissão, distrato e cessão.
4. PDV e automações: painel PDV (corretor da vez, check-in de plantão), filas e roleta de
   leads, vencimento automático, WhatsApp, assinatura eletrônica, webhooks, 2FA.
5. Pós-venda e IA: Portal do CLIENTE (boletos, obra, documentos, chamados), assistência
   técnica, pesquisas, IA (atendimento inicial, leitura de documentos), relatórios.

## Estado atual

- Fase 1 concluída em 30/11/2026 (inclui, a pedido do dono, cadastro de usuários/imobiliárias,
  equipe da imobiliária e troca de senha, que eram da Fase 2).
- Fase 2 concluída em 30/11/2026: tabelas de preço, pré-cadastro, reserva (lock + índice
  único parcial), contratos por modelo, funil de vendas, documentos (Supabase Storage).
  Workflow genérico: mover(ctx, "Lead" | "PreCadastro" | "Reserva", id, situacaoId), com
  perfis permitidos e documentos obrigatórios por situação. Situações padrão em
  src/modules/workflow/padroes.ts (o seed só cria as que faltam em bancos existentes).
- Fase 3 concluída em 30/11/2026: painel CORRESPONDENTE (fila, indicadores, simulador),
  chat (Mensagem) em pré-cadastro e repasse, Repasse (1 por reserva, aberto quando a venda
  finaliza) em kanban, ComissaoRegra (regra mais específica vence) + Comissao gerada na venda,
  nota fiscal, PagamentoLote, distrato (estorna comissões, libera unidade) e Cessao.
  mover() aceita também "Repasse" | "Comissao".
- Fase 4 implementada em 30/11/2026: FilaDistribuicao + FilaMembro (roleta por especificidade),
  Plantao + painel PDV (`/pdv`, `/pdv/recepcao`, `/pdv/corretor-da-vez`, `/gestor/plantao`),
  vencimento automático (`/api/cron/vencimentos` + `vercel.json`), WebhookEntrada + WebhookLog
  (`/api/webhooks/leads/[token]`), 2FA TOTP (RFC 6238 via `node:crypto` + códigos de recuperação),
  e IntegracaoConfig + IntegracaoLog (WhatsApp e Assinatura Eletrônica plugáveis com modo simulação).
- Fase 5 implementada em 30/11/2026: Portal do Cliente (`/cliente/*`), Boleto, EtapaObra,
  ChamadoAssistencia (`/gestor/pos-venda/assistencia`), PesquisaSatisfacao + NPS
  (`/gestor/pos-venda/pesquisas`), Relatórios + exportação CSV (`/gestor/relatorios` e
  `/api/relatorios/exportar`), e AnaliseIA (`/gestor/ia` com suporte a `GEMINI_API_KEY` e fallback local).
- Todas as 5 fases do roadmap concluídas, acrescidas dos painéis `COORDENADOR` e `CONSORCIO`, Assinatura Eletrônica Nativa, Cartão Digital/NFC, Portal White-Label, Web Push e endurecimento completo das Etapas 1 a 10 (segurança, LGPD, cálculos financeiros/consórcio, concorrência, desempenho e cobrança Asaas).
- Publicação segura via `scripts/vercel-build.mjs` (migra apenas em `VERCEL_ENV === "production"` após build bem-sucedido) e CI automático em `.github/workflows/ci.yml`.
- Produção: Vercel (projeto nt-crm) + Supabase São Paulo. Deploy controlado por PR/aprovação antes de merge no `main`.
- Next 16 com Cache Components: leitura de sessão sempre via `auth()` de `lib/auth.ts`
  (marca a rota como dinâmica); páginas dos painéis ficam dentro do Suspense do layout.

## Como trabalhar

- Antes de codar uma funcionalidade, descreva o plano em poucos passos e siga.
- Cada fase termina com: migrations, seed atualizado, testes passando, `npm run build` ok.
- Rode `npm run lint && npm run typecheck && npm test` antes de dizer que terminou.
- Não crie dependências fora da stack sem perguntar. Commits pequenos e descritivos.
- **Manual do Sistema obrigatório (`MANUAL_DO_SISTEMA.md`):** Sempre que criar, alterar ou remover funcionalidades, painéis, rotas ou regras de negócio no NT CRM, atualize o arquivo `MANUAL_DO_SISTEMA.md` (incluindo a seção "Registro de Evoluções") no mesmo commit para manter o manual sempre fiel ao sistema atual.
