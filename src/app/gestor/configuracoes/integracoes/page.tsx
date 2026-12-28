import type { Metadata } from "next";
import type { TipoIntegracao } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { listarIntegracoes } from "@/modules/integracoes/integracoes.service";
import type { ConfigIntegracaoMapa } from "@/modules/integracoes/integracoes.providers";
import { extrairAutomacoesWhatsApp } from "@/modules/integracoes/whatsapp-automacao.regras";
import { GerenciadorIntegracoes } from "./GerenciadorIntegracoes";

export const metadata: Metadata = { title: "Integrações" };

function mapConfig(
  configs: Awaited<ReturnType<typeof listarIntegracoes>>["configs"],
  tipo: TipoIntegracao,
) {
  const c = configs.find((x) => x.tipo === tipo);
  const mapa = (c?.config && typeof c.config === "object" ? c.config : {}) as ConfigIntegracaoMapa;
  const auto = extrairAutomacoesWhatsApp(mapa);
  return {
    tipo,
    provedor: c?.provedor ?? "SIMULACAO",
    ativa: c?.ativa ?? true,
    modoSimulacao: c?.modoSimulacao ?? true,
    baseUrl: mapa.baseUrl ?? "",
    phoneNumberId: mapa.phoneNumberId ?? "",
    instancia: mapa.instancia ?? "",
    temToken: Boolean(mapa.apiToken),
    ...(tipo === "WHATSAPP" ? auto : {}),
  };
}

export default async function IntegracoesPage() {
  const ctx = await exigirContexto("GESTOR");
  const { configs, logs } = await listarIntegracoes(ctx);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Integrações externas</h1>
        <p className="text-sm text-muted-foreground">
          Configure WhatsApp e Assinatura Eletrônica. Enquanto não contratar um provedor, use o modo simulação para testar os fluxos.
        </p>
      </div>
      <GerenciadorIntegracoes
        whatsapp={mapConfig(configs, "WHATSAPP")}
        assinatura={mapConfig(configs, "ASSINATURA_ELETRONICA")}
        logs={logs.map((l) => ({
          id: l.id,
          tipo: l.tipo,
          provedor: l.provedor,
          evento: l.evento,
          destino: l.destino,
          status: l.status,
          detalhes: l.detalhes,
          criadoEm: l.criadoEm.toISOString(),
        }))}
      />
    </div>
  );
}
