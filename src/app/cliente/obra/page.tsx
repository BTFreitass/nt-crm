import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { formatarData } from "@/lib/format";
import { resumoPortalCliente } from "@/modules/posvenda/portal.service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Andamento da obra · Portal do Cliente" };

export default async function ClienteObraPage() {
  const ctx = await exigirContexto("CLIENTE");
  const dados = await resumoPortalCliente(ctx);

  const empreendimentos = Array.from(
    new Map(dados.reservas.map((r) => [r.unidade.bloco.etapa.empreendimento.id, r.unidade.bloco.etapa.empreendimento])).values(),
  );

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Andamento da obra</h1>
        <p className="text-sm text-muted-foreground">
          O acompanhamento detalhado de cronograma de obra ainda não está habilitado nesta versão. Consulte o atendimento para atualizações.
        </p>
      </div>
      {empreendimentos.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">Nenhum empreendimento vinculado.</CardContent>
        </Card>
      ) : (
        empreendimentos.map((emp) => (
          <Card key={emp.id}>
            <CardHeader>
              <CardTitle>{emp.nome}</CardTitle>
              <CardDescription>
                {emp.statusObra} · Previsão de entrega: {formatarData(emp.previsaoEntrega)} · Progresso geral: {emp.percentualObra}%
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-all" style={{ width: `${emp.percentualObra}%` }} />
              </div>
              {emp.etapasObra.length === 0 ? (
                <p className="text-sm text-muted-foreground">Cronograma detalhado em atualização.</p>
              ) : (
                <div className="grid gap-3">
                  {emp.etapasObra.map((etapa) => (
                    <div key={etapa.id} className="grid gap-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{etapa.nome}</span>
                        <span className="text-muted-foreground">{etapa.percentual}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-emerald-600 transition-all" style={{ width: `${etapa.percentual}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
