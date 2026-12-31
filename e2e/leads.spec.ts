import { expect, test } from "@playwright/test";
import { entrar } from "./helpers";

test("corretor cria lead, registra ligação, agenda visita e move no kanban até Visita realizada", async ({ page }) => {
  const nome = `Cliente E2E ${Date.now().toString().slice(-6)}`;
  const telefone = `7998${Date.now().toString().slice(-7)}`;

  await entrar(page, "corretor1@ntcrm.com.br");

  // 1. Cria o lead (cadastro rápido — VIS-24)
  await page.goto("/corretor/leads/novo");
  await page.getByLabel("Nome completo *").fill(nome);
  await page.getByLabel("Telefone *").fill(telefone);
  const empSelect = page.getByLabel(/Empreendimento/);
  const empValue = await empSelect.inputValue();
  if (!empValue) {
    await empSelect.selectOption({ index: 1 });
  }
  await page.getByRole("button", { name: "Cadastrar lead" }).click();
  await expect(page.getByRole("heading", { name: nome })).toBeVisible();
  await expect(page.getByText("Novo", { exact: true }).first()).toBeVisible();

  // 2. Registra uma ligação
  await page.getByRole("radio", { name: "Ligação" }).click();
  await page.getByLabel("Descrição da interação").fill("Primeiro contato, quer visitar no sábado.");
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
  await expect(page.getByText("Primeiro contato, quer visitar no sábado.")).toBeVisible();

  // 3. Agenda a visita
  await page.getByRole("tab", { name: /Tarefas/ }).click();
  await page.getByLabel("Título", { exact: true }).fill("Visita ao decorado");
  await page.getByLabel("Tipo", { exact: true }).selectOption("VISITA");
  await page.getByRole("button", { name: "Agendar visita" }).click();
  await expect(page.getByText("Visita ao decorado")).toBeVisible();

  // 4. Move no kanban até "Visita realizada"
  await page.goto(`/corretor/leads/kanban?q=${encodeURIComponent(nome)}`);
  const coluna = (n: string) => page.getByTestId(`coluna-${n}`);
  await expect(coluna("Novo").getByText(nome)).toBeVisible();

  for (const destino of ["Visita agendada", "Visita realizada"]) {
    await page.getByRole("button", { name: `Mover ${nome}` }).click();
    await page.getByRole("menuitem", { name: destino }).click();
    await expect(coluna(destino).getByText(nome)).toBeVisible();
  }
  await page.reload();
  await expect(coluna("Visita realizada").getByText(nome)).toBeVisible();
  await expect(coluna("Visita realizada").getByTestId("contador")).toHaveText("1");
});

test("kanban recusa mover para situação com campo obrigatório vazio e desfaz", async ({ page }) => {
  await entrar(page, "corretor1@ntcrm.com.br");
  await page.goto("/corretor/leads/kanban?q=Ana Paula");
  await page.getByRole("button", { name: "Mover Ana Paula Ribeiro" }).click();
  await page.getByRole("menuitem", { name: "Pré-cadastro" }).click();
  await expect(page.getByText('Para mover para "Pré-cadastro", preencha: CPF, Renda familiar.')).toBeVisible();
  await expect(page.getByTestId("coluna-Novo").getByText("Ana Paula Ribeiro")).toBeVisible();
});
