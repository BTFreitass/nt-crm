import { describe, expect, it } from "vitest";
import {
  extrairAutomacoesWhatsApp,
  renderizarTemplateWhatsApp,
  TEMPLATE_ANIVERSARIO_PADRAO,
  TEMPLATE_BOAS_VINDAS_PADRAO,
} from "./whatsapp-automacao.regras";

describe("whatsapp-automacao.regras", () => {
  it("extrai flags e aplica templates padrão quando vazios", () => {
    expect(extrairAutomacoesWhatsApp({})).toEqual({
      autoBoasVindasLead: false,
      autoAvisoCorretor: false,
      autoAniversario: false,
      templateBoasVindas: TEMPLATE_BOAS_VINDAS_PADRAO,
      templateAniversario: TEMPLATE_ANIVERSARIO_PADRAO,
    });
    expect(
      extrairAutomacoesWhatsApp({
        autoBoasVindasLead: "true",
        autoAvisoCorretor: "true",
        templateBoasVindas: "Oi {primeiroNome}!",
      }),
    ).toMatchObject({
      autoBoasVindasLead: true,
      autoAvisoCorretor: true,
      autoAniversario: false,
      templateBoasVindas: "Oi {primeiroNome}!",
    });
  });

  it("renderiza variáveis com fallbacks seguros", () => {
    const out = renderizarTemplateWhatsApp("{primeiroNome} ({nome}) - {empresa} - {corretor} - {empreendimento}", {
      nome: "Maria Silva",
      empresa: "Virtus",
    });
    expect(out).toBe("Maria (Maria Silva) - Virtus - nossa equipe - seu imóvel de interesse");
  });
});
