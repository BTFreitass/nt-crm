export const TEMPLATE_BOAS_VINDAS_PADRAO =
  "Olá {primeiroNome}! Recebemos seu contato na {empresa}. Em instantes {corretor} vai te atender por aqui!";

export const TEMPLATE_ANIVERSARIO_PADRAO =
  "Parabéns, {primeiroNome}! 🎂 A equipe da {empresa} deseja um feliz aniversário cheio de saúde e grandes conquistas!";

export type AutomacoesWhatsAppConfig = {
  autoBoasVindasLead: boolean;
  autoAvisoCorretor: boolean;
  autoAniversario: boolean;
  templateBoasVindas: string;
  templateAniversario: string;
};

export function extrairAutomacoesWhatsApp(config: Record<string, string | undefined>): AutomacoesWhatsAppConfig {
  return {
    autoBoasVindasLead: config.autoBoasVindasLead === "true",
    autoAvisoCorretor: config.autoAvisoCorretor === "true",
    autoAniversario: config.autoAniversario === "true",
    templateBoasVindas: config.templateBoasVindas?.trim() || TEMPLATE_BOAS_VINDAS_PADRAO,
    templateAniversario: config.templateAniversario?.trim() || TEMPLATE_ANIVERSARIO_PADRAO,
  };
}

export function renderizarTemplateWhatsApp(
  template: string,
  vars: { nome?: string | null; empresa?: string | null; corretor?: string | null; empreendimento?: string | null },
): string {
  const nome = vars.nome?.trim() || "cliente";
  const primeiroNome = nome.split(/\s+/)[0] || nome;
  const empresa = vars.empresa?.trim() || "nossa equipe";
  const corretor = vars.corretor?.trim() || "nossa equipe";
  const empreendimento = vars.empreendimento?.trim() || "seu imóvel de interesse";
  return template
    .replaceAll("{primeiroNome}", primeiroNome)
    .replaceAll("{nome}", nome)
    .replaceAll("{empresa}", empresa)
    .replaceAll("{corretor}", corretor)
    .replaceAll("{empreendimento}", empreendimento);
}
