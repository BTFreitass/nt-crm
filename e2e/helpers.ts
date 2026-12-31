import { expect, type Page } from "@playwright/test";

export const SENHA = process.env.E2E_SENHA || process.env.SEED_SENHA || "E2eTeste#2026";

let contadorIpTeste = 1;

export function proximoIpTeste() {
  const n = contadorIpTeste++;
  return `10.201.${Math.floor(n / 200)}.${(n % 200) + 1}`;
}

export async function entrar(page: Page, email: string) {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": proximoIpTeste() });

  // Fecha automaticamente o Tour Guiado de primeiro acesso sempre que abrir sobre a tela
  await page.addLocatorHandler(
    page.getByRole("button", { name: "Pular tour" }),
    async (btn) => {
      await btn.click();
    },
  );

  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}
