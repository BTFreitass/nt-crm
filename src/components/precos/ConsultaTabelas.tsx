import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { formatarData, formatarMoeda } from "@/lib/format";
import { listarTabelas, obterTabela, tabelaEstaVigente } from "@/modules/precos/precos.service";
import { NOME_SERIE } from "@/modules/reservas/condicao";
import { NOME_SITUACAO_UNIDADE } from "@/modules/empreendimentos/empreendimentos.regras";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BotaoImprimir } from "@/components/shared/BotaoImprimir";

/** Consulta das tabelas vigentes (corretor, imobiliária): condição e preço de cada unidade. */
export async function ConsultaTabelas({ perfil }: { perfil: Perfil }) {
  const ctx = await exigirContexto(perfil);
  const hoje = new Date();
  const tabelas = (await listarTabelas(ctx)).filter((t) => tabelaEstaVigente(t, hoje));
  const detalhes = await Promise.all(tabelas.map((t) => obterTabela(ctx, t.id)));
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tabelas de preço vigentes</h1>
        <BotaoImprimir />
      </div>
      {tabelas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma tabela vigente nos seus empreendimentos.</p>}
      {detalhes.map(
        (d) =>
          d && (
            <Card key={d.tabela.id}>
              <CardHeader>
                <CardTitle className="text-base">
                  {d.tabela.empreendimento.nome} · {d.tabela.nome}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Vigente desde {formatarData(d.tabela.vigenciaInicio)} · {d.tabela.indexador ?? "sem indexador"} · desconto máximo {Number(d.tabela.descontoMaximo).toLocaleString("pt-BR")}%
                </p>
                <div className="flex flex-wrap gap-1">
                  {d.tabela.series.map((s) => (
                    <Badge key={s.id} variant="outline">
                      {NOME_SERIE[s.tipo]} {Number(s.percentual).toLocaleString("pt-BR")}% em {s.parcelas}x
                    </Badge>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr className="border-b">
                      <th className="py-2 text-left">Unidade</th>
                      <th className="py-2 text-left">Tipologia</th>
                      <th className="py-2 text-left">Situação</th>
                      <th className="py-2 text-right">Preço</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.unidades
                      .filter((u) => u.valor !== null)
                      .map((u) => (
                        <tr key={u.id} className="border-b last:border-0">
                          <td className="py-1.5">
                            {u.bloco.nome} · {u.numero}
                          </td>
                          <td className="py-1.5 text-muted-foreground">{u.tipologia}</td>
                          <td className="py-1.5 text-muted-foreground">{NOME_SITUACAO_UNIDADE[u.situacao]}</td>
                          <td className="py-1.5 text-right tabular-nums">{formatarMoeda(u.valor)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ),
      )}
    </div>
  );
}
