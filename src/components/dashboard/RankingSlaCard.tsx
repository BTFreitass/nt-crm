import { Clock, Zap } from "lucide-react";
import type { LinhaRankingSla } from "@/modules/relatorios/sla-equipe.service";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function formatarDuracao(min: number | null) {
  if (min === null) return "Sem 1º contato";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

export function RankingSlaCard({ linhas }: { linhas: LinhaRankingSla[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="size-4 text-primary" /> Ranking de Tempo Médio de 1º Atendimento (SLA — 60 dias)
        </CardTitle>
        <CardDescription>
          Mede em quanto tempo cada corretor realiza o primeiro contato após o lead entrar no CRM.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {linhas.length === 0 ? (
          <p className="py-4 text-xs text-muted-foreground">Ainda não há leads recentes suficientes para calcular o SLA da equipe.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Corretor</th>
                  <th className="py-2 pr-3 text-right">Leads (60d)</th>
                  <th className="py-2 pr-3 text-right">Tempo médio 1º contato</th>
                  <th className="py-2 pr-3 text-right">Atendidos ≤ 15 min</th>
                  <th className="py-2 text-right">Sem contato</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {linhas.map((l, i) => (
                  <tr key={l.corretorId}>
                    <td className="py-2.5 pr-3 font-semibold text-muted-foreground">{i + 1}º</td>
                    <td className="py-2.5 pr-3 font-semibold">{l.corretorNome}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{l.totalLeads}</td>
                    <td className="py-2.5 pr-3 text-right">
                      <Badge
                        variant={
                          l.tempoMedioMin === null
                            ? "secondary"
                            : l.tempoMedioMin <= 30
                              ? "default"
                              : l.tempoMedioMin <= 180
                                ? "outline"
                                : "destructive"
                        }
                      >
                        {formatarDuracao(l.tempoMedioMin)}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <Zap className="size-3" /> {l.taxaRapido15m}%
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      <span className={l.semContato > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}>
                        {l.semContato}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
