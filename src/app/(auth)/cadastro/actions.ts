"use server";

import { signIn } from "@/lib/auth";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { executar, type Resultado } from "@/lib/result";
import { cadastrarNovaEmpresa } from "@/modules/saas/onboarding.service";

export async function cadastrarEmpresaAction(dados: unknown): Promise<Resultado<{ destino: string }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "saas_cadastro",
      rota: "/cadastro",
      limite: 5,
      janelaMs: 30 * 60_000,
      strikesParaBloqueio: 2,
      bloqueioMs: 30 * 60_000,
      mensagem: "Limite de cadastros temporariamente atingido para este endereço. Tente novamente mais tarde.",
    });
    const d = dados as { email?: string; senha?: string };
    const criado = await cadastrarNovaEmpresa(dados);
    await signIn("credentials", {
      email: criado.email,
      senha: d.senha ?? "",
      codigoTotp: "",
      redirect: false,
    });
    return { destino: "/gestor" };
  });
}
