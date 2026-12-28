import { criarZipBuffer } from "@/lib/zip";

/** Escapa uma célula CSV e protege contra CSV Injection (=, +, -, @) exceto números negativos simples. */
export function csvCelula(v: unknown): string {
  if (v === null || v === undefined) return '""';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d+(?:[.,]\d+)?$/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

/** Gera CSV UTF-8 com BOM e separador ";" pronto para abrir corretamente no Microsoft Excel. */
export function gerarCsvExcel(cabecalho: string[], linhas: unknown[][]): Buffer {
  const corpo = [cabecalho.map(csvCelula).join(";"), ...linhas.map((r) => r.map(csvCelula).join(";"))].join("\r\n");
  return Buffer.from("\uFEFF" + corpo, "utf8");
}

export type DadosBackupEmpresa = {
  exportadoEm: string;
  empresa: { id: string; nome: string; slug: string; tipo: string; plano: string; statusAssinatura: string };
  leads: Array<{
    id: string;
    nome: string;
    cpf: string | null;
    telefone: string | null;
    email: string | null;
    rendaFamiliar: number | null;
    origem: string | null;
    situacao: string;
    corretor: string | null;
    empreendimento: string | null;
    tags: string[];
    criadoEm: string;
  }>;
  preCadastros: Array<{
    id: string;
    cliente: string;
    cpf: string | null;
    empreendimento: string;
    corretor: string;
    correspondente: string | null;
    situacao: string;
    rendaComprovada: number;
    valorFinanciamento: number | null;
    banco: string | null;
    criadoEm: string;
  }>;
  reservas: Array<{
    id: string;
    cliente: string;
    empreendimento: string;
    unidade: string;
    corretor: string;
    situacao: string;
    valorTabela: number;
    valorTotal: number;
    ativa: boolean;
    criadoEm: string;
  }>;
  empreendimentos: Array<{
    id: string;
    nome: string;
    cidade: string;
    uf: string;
    statusObra: string;
    percentualObra: number;
    ativo: boolean;
  }>;
  imoveisAvulsos: Array<{
    id: string;
    codigo: string | null;
    titulo: string;
    finalidade: string;
    status: string;
    cidade: string;
    bairro: string | null;
    valorVenda: number | null;
    valorLocacao: number | null;
  }>;
  comissoes: Array<{
    id: string;
    beneficiario: string;
    tipo: string;
    valor: number;
    situacao: string;
    criadoEm: string;
  }>;
  financeiro: Array<{
    id: string;
    tipo: string;
    categoria: string;
    descricao: string;
    valor: number;
    status: string;
    vencimento: string;
    pagoEm: string | null;
  }>;
  consorcios: Array<{
    id: string;
    clienteNome: string;
    administradora: string;
    grupo: string | null;
    cota: string | null;
    valorCarta: number;
    valorParcela: number;
    status: string;
    corretor: string;
    criadoEm: string;
  }>;
  tarefas: Array<{
    id: string;
    titulo: string;
    dataHora: string;
    concluida: boolean;
    responsavel: string;
  }>;
  equipe: Array<{
    id: string;
    nome: string;
    email: string;
    telefone: string | null;
    creci: string | null;
    perfis: string[];
    ativo: boolean;
    criadoEm: string;
  }>;
};

/** Monta o pacote .ZIP completo (10 CSVs Excel + backup-completo.json + LEIA-ME.txt). */
export function montarPacoteBackupZip(dados: DadosBackupEmpresa): Buffer {
  const readme = [
    `Backup Completo NT CRM - ${dados.empresa.nome}`,
    `Slug: ${dados.empresa.slug}`,
    `Plano: ${dados.empresa.plano} (${dados.empresa.statusAssinatura})`,
    `Exportado em: ${dados.exportadoEm}`,
    "",
    "Conteúdo do pacote:",
    `- 01-leads.csv (${dados.leads.length} registros)`,
    `- 02-pre-cadastros.csv (${dados.preCadastros.length} registros)`,
    `- 03-reservas.csv (${dados.reservas.length} registros)`,
    `- 04-empreendimentos.csv (${dados.empreendimentos.length} registros)`,
    `- 05-imoveis-avulsos.csv (${dados.imoveisAvulsos.length} registros)`,
    `- 06-comissoes.csv (${dados.comissoes.length} registros)`,
    `- 07-financeiro.csv (${dados.financeiro.length} registros)`,
    `- 08-consorcios.csv (${dados.consorcios.length} registros)`,
    `- 09-tarefas.csv (${dados.tarefas.length} registros)`,
    `- 10-equipe.csv (${dados.equipe.length} registros)`,
    "- backup-completo.json (todos os dados estruturados em UTF-8)",
    "",
    "Segurança / LGPD: senhas, segredos 2FA e tokens de integração nunca são incluídos neste backup.",
  ].join("\r\n");

  const arquivos = [
    { nome: "LEIA-ME.txt", dados: Buffer.from(readme, "utf8") },
    {
      nome: "01-leads.csv",
      dados: gerarCsvExcel(
        ["ID", "Nome", "CPF", "Telefone", "E-mail", "Renda Familiar", "Origem", "Situação", "Corretor", "Empreendimento", "Etiquetas", "Criado em"],
        dados.leads.map((l) => [l.id, l.nome, l.cpf, l.telefone, l.email, l.rendaFamiliar, l.origem, l.situacao, l.corretor, l.empreendimento, l.tags.join(", "), l.criadoEm]),
      ),
    },
    {
      nome: "02-pre-cadastros.csv",
      dados: gerarCsvExcel(
        ["ID", "Cliente", "CPF", "Empreendimento", "Corretor", "Correspondente", "Situação", "Renda Comprovada", "Valor Financiamento", "Banco", "Criado em"],
        dados.preCadastros.map((p) => [p.id, p.cliente, p.cpf, p.empreendimento, p.corretor, p.correspondente, p.situacao, p.rendaComprovada, p.valorFinanciamento, p.banco, p.criadoEm]),
      ),
    },
    {
      nome: "03-reservas.csv",
      dados: gerarCsvExcel(
        ["ID", "Cliente", "Empreendimento", "Unidade", "Corretor", "Situação", "Valor Tabela", "Valor Total", "Ativa", "Criado em"],
        dados.reservas.map((r) => [r.id, r.cliente, r.empreendimento, r.unidade, r.corretor, r.situacao, r.valorTabela, r.valorTotal, r.ativa ? "Sim" : "Não", r.criadoEm]),
      ),
    },
    {
      nome: "04-empreendimentos.csv",
      dados: gerarCsvExcel(
        ["ID", "Nome", "Cidade", "UF", "Status Obra", "% Obra", "Ativo"],
        dados.empreendimentos.map((e) => [e.id, e.nome, e.cidade, e.uf, e.statusObra, e.percentualObra, e.ativo ? "Sim" : "Não"]),
      ),
    },
    {
      nome: "05-imoveis-avulsos.csv",
      dados: gerarCsvExcel(
        ["ID", "Código", "Título", "Finalidade", "Status", "Cidade", "Bairro", "Valor Venda", "Valor Locação"],
        dados.imoveisAvulsos.map((i) => [i.id, i.codigo, i.titulo, i.finalidade, i.status, i.cidade, i.bairro, i.valorVenda, i.valorLocacao]),
      ),
    },
    {
      nome: "06-comissoes.csv",
      dados: gerarCsvExcel(
        ["ID", "Beneficiário", "Tipo", "Valor", "Situação", "Criado em"],
        dados.comissoes.map((c) => [c.id, c.beneficiario, c.tipo, c.valor, c.situacao, c.criadoEm]),
      ),
    },
    {
      nome: "07-financeiro.csv",
      dados: gerarCsvExcel(
        ["ID", "Tipo", "Categoria", "Descrição", "Valor", "Status", "Vencimento", "Pago em"],
        dados.financeiro.map((f) => [f.id, f.tipo, f.categoria, f.descricao, f.valor, f.status, f.vencimento, f.pagoEm]),
      ),
    },
    {
      nome: "08-consorcios.csv",
      dados: gerarCsvExcel(
        ["ID", "Cliente", "Administradora", "Grupo", "Cota", "Valor Carta", "Valor Parcela", "Status", "Corretor", "Criado em"],
        dados.consorcios.map((c) => [c.id, c.clienteNome, c.administradora, c.grupo, c.cota, c.valorCarta, c.valorParcela, c.status, c.corretor, c.criadoEm]),
      ),
    },
    {
      nome: "09-tarefas.csv",
      dados: gerarCsvExcel(
        ["ID", "Título", "Data/Hora", "Concluída", "Responsável"],
        dados.tarefas.map((t) => [t.id, t.titulo, t.dataHora, t.concluida ? "Sim" : "Não", t.responsavel]),
      ),
    },
    {
      nome: "10-equipe.csv",
      dados: gerarCsvExcel(
        ["ID", "Nome", "E-mail", "Telefone", "CRECI", "Perfis", "Ativo", "Criado em"],
        dados.equipe.map((u) => [u.id, u.nome, u.email, u.telefone, u.creci, u.perfis.join(", "), u.ativo ? "Sim" : "Não", u.criadoEm]),
      ),
    },
    {
      nome: "backup-completo.json",
      dados: Buffer.from(JSON.stringify(dados, null, 2), "utf8"),
    },
  ];

  return criarZipBuffer(arquivos);
}
