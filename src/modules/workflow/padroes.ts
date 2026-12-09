/** Situações padrão de cada processo (criadas para toda empresa nova e no seed). */
type Padrao = {
  nome: string;
  cor: string;
  prazoHoras?: number;
  finaliza?: boolean;
  cancela?: boolean;
  campos?: string[];
  documentos?: string[];
  perfis?: ("GESTOR" | "IMOBILIARIA" | "CORRETOR" | "CORRESPONDENTE")[];
};

export const PADRAO_LEAD: Padrao[] = [
  { nome: "Novo", cor: "#0ea5e9", prazoHoras: 2 },
  { nome: "Atendimento IA", cor: "#8b5cf6", prazoHoras: 24 },
  { nome: "Aguardando corretor", cor: "#f59e0b", prazoHoras: 4 },
  { nome: "Tentativa de contato 1", cor: "#fb923c", prazoHoras: 24 },
  { nome: "Tentativa de contato 2", cor: "#f97316", prazoHoras: 24 },
  { nome: "Em atendimento", cor: "#3b82f6", prazoHoras: 72 },
  { nome: "Visita agendada", cor: "#6366f1", prazoHoras: 168, campos: ["telefone"] },
  { nome: "Visita realizada", cor: "#14b8a6", prazoHoras: 72 },
  { nome: "Visita cancelada", cor: "#94a3b8" },
  { nome: "Pré-cadastro", cor: "#06b6d4", campos: ["cpf", "rendaFamiliar"] },
  { nome: "Com reserva", cor: "#eab308" },
  { nome: "Venda realizada", cor: "#16a34a", finaliza: true },
  { nome: "Perdido", cor: "#dc2626", cancela: true, campos: ["motivoPerda"] },
];

export const PADRAO_PRECADASTRO: Padrao[] = [
  { nome: "Nova avaliação", cor: "#0ea5e9", prazoHoras: 24 },
  { nome: "Anexando documentos", cor: "#f59e0b", prazoHoras: 72 },
  { nome: "Aguardando correspondente", cor: "#8b5cf6", prazoHoras: 24, campos: ["correspondenteId"], documentos: ["Documento de identidade", "Comprovante de renda"] },
  { nome: "Em análise do correspondente", cor: "#3b82f6", prazoHoras: 72, perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Condicionado", cor: "#eab308", campos: ["parecer"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Aprovado", cor: "#16a34a", finaliza: true, perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Reprovado", cor: "#dc2626", cancela: true, campos: ["parecer"], perfis: ["CORRESPONDENTE", "GESTOR"] },
];

export const PADRAO_RESERVA: Padrao[] = [
  { nome: "Nova reserva", cor: "#0ea5e9", prazoHoras: 48 },
  { nome: "Revisão de dados do cliente", cor: "#8b5cf6", prazoHoras: 24, campos: ["pessoa.cpf", "pessoa.endereco"] },
  { nome: "Pendência", cor: "#f59e0b" },
  { nome: "Aprovada", cor: "#22c55e", campos: ["aprovada"], perfis: ["GESTOR"] },
  { nome: "Envio ao ERP / boleto de sinal", cor: "#06b6d4", campos: ["aprovada"] },
  { nome: "Validação de contrato", cor: "#6366f1", campos: ["aprovada"] },
  { nome: "Vendida", cor: "#16a34a", finaliza: true, campos: ["aprovada", "contratoAssinado"], perfis: ["GESTOR"] },
  { nome: "Cancelada", cor: "#dc2626", cancela: true, campos: ["motivoCancelamento"] },
];

export const PADRAO_REPASSE: Padrao[] = [
  { nome: "Documentação", cor: "#0ea5e9", prazoHoras: 120, documentos: ["Contrato de compra e venda", "Documento de identidade", "Comprovante de renda"] },
  { nome: "Engenharia / avaliação", cor: "#8b5cf6", prazoHoras: 240, campos: ["valorAvaliacao"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Conformidade", cor: "#f59e0b", prazoHoras: 120, perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Emissão do contrato", cor: "#3b82f6", prazoHoras: 120, campos: ["banco"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Assinatura", cor: "#6366f1", prazoHoras: 168, campos: ["numeroContrato", "dataAssinatura"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Registro em cartório", cor: "#14b8a6", prazoHoras: 720, campos: ["dataRegistro"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Recurso liberado", cor: "#16a34a", finaliza: true, campos: ["dataLiberacao"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  { nome: "Cancelado", cor: "#dc2626", cancela: true, perfis: ["CORRESPONDENTE", "GESTOR"] },
];

export const PADRAO_COMISSAO: Padrao[] = [
  { nome: "Prevista", cor: "#94a3b8" },
  { nome: "Liberada", cor: "#0ea5e9", campos: ["reserva.contratoAssinado", "repasseConcluido"], perfis: ["GESTOR"] },
  { nome: "Aguardando nota fiscal", cor: "#f59e0b", prazoHoras: 240, campos: ["reserva.contratoAssinado"] },
  { nome: "Nota fiscal recebida", cor: "#6366f1", campos: ["notaFiscal"] },
  { nome: "Paga", cor: "#16a34a", finaliza: true, campos: ["pagoEm"], perfis: ["GESTOR"] },
  { nome: "Cancelada", cor: "#dc2626", cancela: true, perfis: ["GESTOR"] },
];

export const PADROES = {
  LEAD: PADRAO_LEAD,
  PRECADASTRO: PADRAO_PRECADASTRO,
  RESERVA: PADRAO_RESERVA,
  REPASSE: PADRAO_REPASSE,
  COMISSAO: PADRAO_COMISSAO,
} as const;

export const MODELO_CONTRATO_PADRAO = `# PROPOSTA E RESERVA DE COMPRA DE IMÓVEL

**Empreendimento:** {{empreendimento.nome}} — {{empreendimento.cidade}}/{{empreendimento.uf}}
**Unidade:** {{unidade.numero}} · {{unidade.bloco}} · {{unidade.etapa}} · {{unidade.tipologia}} · área privativa {{unidade.areaPrivativa}} m²

## 1. Comprador(es)
**{{cliente.nome}}**, CPF {{cliente.cpf}}, {{cliente.estadoCivil}}, {{cliente.profissao}}, residente em {{cliente.endereco}}.
{{associados}}

## 2. Preço e condição de pagamento
Valor total: **{{reserva.valorTotal}}** ({{reserva.valorTotalExtenso}}).
Tabela de preço: {{reserva.tabela}}. Índice de correção: {{reserva.indexador}}.

{{condicao}}

## 3. Validade da reserva
Esta reserva vale até {{reserva.validade}}. Sem a confirmação do sinal até essa data, a unidade volta a ficar disponível.

## 4. Intermediação
Corretor(a): {{corretor.nome}} — CRECI {{corretor.creci}} · {{imobiliaria.nome}}

{{empreendimento.cidade}}, {{hoje}}.

______________________________
{{cliente.nome}} (comprador)

______________________________
Vendedora
`;
