import type { Metadata } from "next";
import { Download } from "lucide-react";
import { exigirContexto } from "@/lib/auth";
import { resumoAssinatura } from "@/modules/saas/planos.service";
import { BannerAlertaLimitePlano, calcularAlertasLimitePlano } from "@/components/saas/BannerAlertaLimitePlano";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="text-base">Backup Completo da Imobiliária (1 clique · LGPD)</CardTitle>
            <CardDescription>
              Baixe um arquivo .ZIP com 10 planilhas Excel (leads, pré-cadastros, reservas, empreendimentos, imóveis avulsos, comissões, financeiro, consórcios, tarefas e equipe) mais o JSON completo. Senhas e tokens nunca são incluídos.
            </CardDescription>
          </div>
          <Button asChild variant="outline">
            <a href="/api/exportar/backup" download>
              <Download className="mr-1.5 size-4" /> Baixar Backup Completo (.ZIP)
            </a>
          </Button>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Por segurança, cada download fica registrado na auditoria do sistema. Limite de 5 exportações a cada 10 minutos por IP.
        </CardContent>
      </Card>
    </div>
  );
}
