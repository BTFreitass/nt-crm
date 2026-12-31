import { expect, test } from "@playwright/test";
import { entrar, proximoIpTeste } from "./helpers";

test("sem login, painel redireciona para o login", async ({ page }) => {
  await page.goto("/corretor");
  await expect(page).toHaveURL(/\/login\?voltar=%2Fcorretor/);
});

test("senha errada mostra erro", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": proximoIpTeste() });
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("corretor1@ntcrm.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});

test("corretor entra no painel dele e não acessa o do gestor", async ({ page }) => {
  await entrar(page, "corretor1@ntcrm.com.br");
  await expect(page).toHaveURL(/\/corretor$/);
  await page.goto("/gestor");
  await expect(page).toHaveURL(/\/escolher-painel\?negado=1/);
  await expect(page.getByText("Você não tem acesso àquele painel.")).toBeVisible();
});

test("usuário com dois perfis escolhe o painel", async ({ page }) => {
  await entrar(page, "gestor@ntcrm.com.br");
  await expect(page).toHaveURL(/\/escolher-painel/);
  await page.getByRole("button", { name: /Corretor/ }).click();
  await expect(page).toHaveURL(/\/corretor$/);
  await expect(page.getByText("Corretor", { exact: true }).first()).toBeVisible();
});
