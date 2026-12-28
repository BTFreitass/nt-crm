import { describe, expect, it } from "vitest";
import { csvCelula, gerarCsvExcel, montarPacoteBackupZip } from "./backup.regras";

describe("backup.regras", () => {
  it("protege contra CSV injection e gera BOM UTF-8", () => {
    expect(csvCelula("=1+1")).toBe(`"'=1+1"`);
    expect(csvCelula("-150,50")).toBe(`"-150,50"`);
    const csv = gerarCsvExcel(["Nome", "Valor"], [["Ana", "100"]]).toString("utf8");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"Nome";"Valor"\r\n"Ana";"100"`);
  });

  it("monta arquivo PKZIP válido contendo os 10 CSVs, JSON e LEIA-ME", () => {
    const zip = montarPacoteBackupZip({
      exportadoEm: "2026-12-27T21:00:00.000Z",
      empresa: { id: "e1", nome: "Virtus", slug: "virtus", tipo: "IMOBILIARIA", plano: "profissional", statusAssinatura: "ATIVA" },
      leads: [],
      preCadastros: [],
      reservas: [],
      empreendimentos: [],
      imoveisAvulsos: [],
      comissoes: [],
      financeiro: [],
      consorcios: [],
      tarefas: [],
      equipe: [],
    });
    expect(zip.subarray(0, 4).toString("hex")).toBe("504b0304");
    const txt = zip.toString("utf8");
    for (const nome of [
      "LEIA-ME.txt",
      "01-leads.csv",
      "02-pre-cadastros.csv",
      "03-reservas.csv",
      "04-empreendimentos.csv",
      "05-imoveis-avulsos.csv",
      "06-comissoes.csv",
      "07-financeiro.csv",
      "08-consorcios.csv",
      "09-tarefas.csv",
      "10-equipe.csv",
      "backup-completo.json",
    ]) {
      expect(txt).toContain(nome);
    }
  });
});
