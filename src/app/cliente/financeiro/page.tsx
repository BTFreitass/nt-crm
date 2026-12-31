import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { formatarData, formatarMoeda } from "@/lib/format";
import { resumoPortalCliente } from "@/modules/posvenda/portal.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BotaoCopiarLinha } from "@/components/cliente/AcoesCliente";

export const metadata: Metadata = { title: "Financeiro · Portal do Cliente" };

export default async function ClienteFinanceiroPage() {
  const ctx = await exigirContexto("CLIENTE");
  const dados = await resumoPortalCliente(ctx);
  // FUN-09: oculta boletos simulados (linha digitável fictícia 34191.09008) até integração bancária real
  const boletosReais = dados.boletos.filter(
    (b) => b.linhaDigitavel && !b.linhaDigitavel.startsWith("34191.09008"),
  );

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Financeiro</h1>
        <p className="text-sm text-muted-foreground">
          A emissão de boletos pelo portal ainda não está habilitada. Para segunda via ou dúvidas financeiras, fale diretamente com o atendimento da empresa.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Meus boletos ({boletosReais.length})</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {boletosReais.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum boleto bancário emitido para o seu contrato no momento. Em caso de dúvida, fale com a central de atendimento da construtora.
            </p>
          ) : (
            boletosReais.map((b) => (
              <div key={b.id} className="grid gap-2 rounded-md border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {b.descricao} · Unid. {b.reserva.unidade.numero}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Nosso nº {b.nossoNumero} · Vencimento {formatarData(b.vencimento)}
                      {b.pagoEm ? ` · Pago em ${formatarData(b.pagoEm)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold">{formatarMoeda(b.valor)}</span>
                    <Badge
                      variant={
                        b.statusEfetivo === "PAGO"
                          ? "default"
                          : b.statusEfetivo === "VENCIDO"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {b.statusEfetivo}
                    </Badge>
                  </div>
                </div>
                {b.statusEfetivo !== "PAGO" && b.statusEfetivo !== "CANCELADO" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted px-2.5 py-1.5">
                    <code className="text-xs break-all">{b.linhaDigitavel}</code>
                    <BotaoCopiarLinha linha={b.linhaDigitavel} />
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
