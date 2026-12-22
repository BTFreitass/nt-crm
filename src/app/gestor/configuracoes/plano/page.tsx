import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { resumoAssinatura } from "@/modules/saas/planos.service";
import { BannerAlertaLimitePlano, calcularAlertasLimitePlano } from "@/components/saas/BannerAlertaLimitePlano";
import { GerenciadorPlano } from "./GerenciadorPlano";

export const metadata: Metadata = { title: "Plano e cobrança" };

export default async function PlanoPage() {
  const ctx = await exigirContexto("GESTOR");
  const { empresa, uso, faturas, planos } = await resumoAssinatura(ctx);
  const alertasLimite = calcularAlertasLimitePlano(uso, {
    usuarios: empresa.limiteUsuarios,
    leads: empresa.limiteLeads,
    empreendimentos: empresa.limiteEmpreendimentos,
  });

  return (
    <div className="grid gap-4">
      <BannerAlertaLimitePlano alertas={alertasLimite} />
      <div>
        <h1 className="text-2xl font-semibold">Plano e cobrança</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie o plano contratado, acompanhe os limites de uso da sua empresa e consulte faturas.
        </p>
      </div>
      <GerenciadorPlano
        planoAtual={empresa.plano}
        statusAssinatura={empresa.statusAssinatura}
        bloqueadaMotivo={empresa.bloqueadaMotivo}
        trialAte={empresa.trialAte?.toISOString() ?? null}
        uso={uso}
        limites={{
          usuarios: empresa.limiteUsuarios,
          leads: empresa.limiteLeads,
          empreendimentos: empresa.limiteEmpreendimentos,
        }}
        planos={planos}
        podeEditarValores={Boolean(ctx.superAdmin)}
        faturas={faturas.map((f) => ({
          id: f.id,
          competencia: f.competencia,
          plano: f.plano,
          valor: Number(f.valor),
          vencimento: f.vencimento.toISOString(),
          status: f.status,
          pagoEm: f.pagoEm?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
