import { expect, test } from "@playwright/test";
import { entrar } from "./helpers";

const ROTAS_PUBLICAS = ["/login", "/status", "/pagina-inexistente-404"];

const ROTAS_PAINEL_CORRETOR = [
  "/corretor",
  "/corretor/leads/novo",
  "/corretor/leads/kanban",
  "/corretor/agenda",
  "/corretor/disponibilidade",
];

test.describe("Auditoria visual, responsividade e hidratação (Onda 4 / Onda 5)", () => {
  test("páginas públicas sem overflow horizontal no mobile (390x844) e sem erro de hidratação", async ({ page }) => {
    const errosHidratacao: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && /hydration|418|423|425/i.test(msg.text())) {
        errosHidratacao.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 390, height: 844 });
    for (const rota of ROTAS_PUBLICAS) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Overflow horizontal em ${rota} (mobile 390px)`).toBeLessThanOrEqual(2);
    }

    // Página 404 personalizada (VIS-14 / FUN-27)
    await page.goto("/pagina-inexistente-404");
    await expect(page.getByText(/Página não encontrada/i)).toBeVisible();
    expect(errosHidratacao, "Erros de hidratação no console").toEqual([]);
  });

  test("painel do corretor sem overflow horizontal em desktop (1366x768) e mobile (390x844)", async ({ page }) => {
    const errosHidratacao: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && /hydration|418|423|425/i.test(msg.text())) {
        errosHidratacao.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await entrar(page, "corretor1@ntcrm.com.br");

    for (const rota of ROTAS_PAINEL_CORRETOR) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);
      const overflowDesktop = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowDesktop, `Overflow desktop em ${rota}`).toBeLessThanOrEqual(2);
    }

    // Verifica menu lateral (sidebar) visível em desktop
    await page.goto("/corretor");
    await expect(page.getByRole("complementary", { name: "Navegação lateral" })).toBeVisible();

    // Testa em viewport mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    for (const rota of ROTAS_PAINEL_CORRETOR) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);
      const overflowMobile = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowMobile, `Overflow mobile em ${rota}`).toBeLessThanOrEqual(2);
    }

    expect(errosHidratacao, "Erros de hidratação no console").toEqual([]);
  });
});
