import Link from "next/link";
import { exigirContexto } from "@/lib/auth";
import { formatarData } from "@/lib/format";
import { listarTabelas, tabelaEstaVigente } from "@/modules/precos/precos.service";
import { opcoesEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { NOME_SERIE } from "@/modules/reservas/condicao";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormTabela } from "@/components/precos/FormTabela";

export const metadata = { title: "Tabelas de preço" };

export default async function Page() {
  const ctx = await exigirContexto("GESTOR");
  const [tabelas, emps] = await Promise.all([listarTabelas(ctx), opcoesEmpreendimentos(ctx)]);
  const hoje = new Date();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Tabelas de preço</h1>
        {emps.length > 0 && <FormTabela empreendimentos={emps} />}
      </div>
      {tabelas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma tabela cadastrada.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {tabelas.map((t) => {
          const vigente = tabelaEstaVigente(t, hoje);
          return (
            <Link key={t.id} href={`/gestor/tabelas-preco/${t.id}`}>
              <Card className="h-full transition hover:border-primary">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2 text-base">
                    {t.nome}
                    {vigente ? <Badge className="bg-green-600 text-white">Vigente</Badge> : !t.ativa ? <Badge variant="outline">Inativa</Badge> : <Badge variant="secondary">Fora da vigência</Badge>}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {t.empreendimento.nome} · {formatarData(t.vigenciaInicio)} {t.vigenciaFim ? `a ${formatarData(t.vigenciaFim)}` : "em diante"} · {t._count.itens} unidade(s) com preço
                  </p>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1 text-xs">
                  {t.series.map((s) => (
                    <Badge key={s.id} variant="outline">
                      {NOME_SERIE[s.tipo]} {Number(s.percentual).toLocaleString("pt-BR")}% · {s.parcelas}x
                    </Badge>
                  ))}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
