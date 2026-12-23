import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { listarAnalisesIA, obterConsumoIAMes } from "@/modules/ia/ia.service";
import { CopilotoNtCard } from "@/components/ia/CopilotoNtCard";
import { PainelIA } from "./PainelIA";

export const metadata: Metadata = { title: "Assistente de IA" };

export default async function IaGestorPage() {
  const ctx = await exigirContexto("GESTOR");
  const [historico, consumo] = await Promise.all([listarAnalisesIA(ctx), obterConsumoIAMes(ctx.empresaId)]);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Assistente de IA</h1>
        <p className="text-sm text-muted-foreground">
          Qualificação inicial de leads e leitura automática de documentos para acelerar o pré-cadastro.
        </p>
      </div>
      <CopilotoNtCard />
      <PainelIA
        geminiConfigurado={Boolean(process.env.GEMINI_API_KEY)}
        consumo={consumo}
        historico={historico.map((h) => ({
          id: h.id,
          tipo: h.tipo,
          provedor: h.provedor,
          entrada: h.entrada,
          usuarioNome: h.usuario?.nome ?? null,
          criadoEm: h.criadoEm.toISOString(),
        }))}
      />
    </div>
  );
}
