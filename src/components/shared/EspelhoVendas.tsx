import Link from "next/link";
import { Building2 } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { PAINEIS } from "@/lib/paineis";
import { formatarData } from "@/lib/format";
import { espelhoDeVendas } from "@/modules/empreendimentos/empreendimentos.service";
import { precosVigentesDoEmpreendimento } from "@/modules/precos/precos.service";
import { filtroEspelhoSchema } from "@/modules/empreendimentos/empreendimentos.schema";
import { podeGerenciarEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.policy";
import { SITUACOES_UNIDADE } from "@/modules/empreendimentos/empreendimentos.regras";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GradeEspelho, type EtapaEspelho } from "./GradeEspelho";
import { BotaoImprimir } from "./BotaoImprimir";

const selectCls =
  "h-9 rounded-md border border-input bg-background px-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Espelho de vendas: totais, filtros e grade por etapa > bloco. Usado por todos os painéis. */
export async function EspelhoVendas({ perfil, searchParams }: { perfil: Perfil; searchParams: Record<string, string | string[] | undefined> }) {
  const ctx = await exigirContexto(perfil);
  const plano = Object.fromEntries(Object.entries(searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v || undefined]));
  const filtro = filtroEspelhoSchema.parse(plano);
  const dados = await espelhoDeVendas(ctx, filtro);

  if (!dados.empreendimento) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
          <Building2 className="size-10 text-muted-foreground" />
          <p className="font-medium">Nenhum empreendimento disponível para você.</p>
          {perfil === "GESTOR" && (
            <Button asChild className="mt-2">
              <Link href="/gestor/empreendimentos">Cadastrar empreendimento</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const { empreendimento: emp, totais } = dados;
  const { tabela, precos } = await precosVigentesDoEmpreendimento(ctx.empresaId, emp.id);
  const blocosDisponiveis = (dados.estrutura ?? []).filter((e) => !filtro.etapa || e.id === filtro.etapa).flatMap((e) => e.blocos);
  const etapas: EtapaEspelho[] = dados.etapas.map((e) => ({
    id: e.id,
    nome: e.nome,
    blocos: e.blocos.map((b) => ({
      id: b.id,
      nome: b.nome,
      unidades: b.unidades.map((u) => ({
        id: u.id,
        numero: u.numero,
        tipologia: u.tipologia,
        andar: u.andar,
        areaPrivativa: Number(u.areaPrivativa),
        areaTotal: Number(u.areaTotal),
        areaTerreno: u.areaTerreno ? Number(u.areaTerreno) : null,
        fracaoIdeal: u.fracaoIdeal ? Number(u.fracaoIdeal) : null,
        situacao: u.situacao,
        motivoBloqueio: u.motivoBloqueio,
        valor: precos.get(u.id) ?? null,
      })),
    })),
  }));

  const cards = [
    { id: "", rotulo: "Unidades", valor: totais.unidades, cor: undefined },
    ...SITUACOES_UNIDADE.map((s) => ({ id: s.id, rotulo: s.nome, valor: totais[s.id], cor: s.cor })),
  ];

  const linkSituacao = (sitId: string) => {
    const p = new URLSearchParams();
    p.set("empreendimento", emp.id);
    if (filtro.etapa) p.set("etapa", filtro.etapa);
    if (filtro.bloco) p.set("bloco", filtro.bloco);
    if (sitId) p.set("situacao", sitId);
    return `?${p.toString()}`;
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Espelho de vendas</p>
          <h1 className="text-2xl font-semibold">{emp.nome}</h1>
          <p className="text-sm text-muted-foreground">
            {emp.cidade}/{emp.uf} · {emp.statusObra} · obra {emp.percentualObra}%
            {emp.previsaoEntrega && <> · entrega prevista {formatarData(emp.previsaoEntrega)}</>}
          </p>
        </div>
        <BotaoImprimir />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((c) => {
          const ativo = (filtro.situacao ?? "") === c.id;
          return (
            <Link key={c.rotulo} href={linkSituacao(c.id)} className="group">
              <Card className={`py-3 transition-colors group-hover:border-primary ${ativo ? "border-primary ring-1 ring-primary/30" : ""}`}>
                <CardContent className="px-3">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {c.cor && <span className="size-2.5 rounded-full" style={{ background: c.cor }} />}
                    {c.rotulo}
                  </p>
                  <p className="text-2xl font-semibold tabular-nums" data-testid={`total-${c.rotulo}`}>
                    {c.valor}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div>
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>Vendido</span>
          <span>{totais.percentualVendido.toLocaleString("pt-BR")}%</span>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
          {SITUACOES_UNIDADE.filter((s) => s.id !== "DISPONIVEL").map((s) => (
            <div key={s.id} style={{ width: `${totais.unidades ? (totais[s.id] / totais.unidades) * 100 : 0}%`, background: s.cor }} title={`${s.nome}: ${totais[s.id]}`} />
          ))}
        </div>
      </div>

      <form className="no-print flex flex-wrap items-end gap-2" method="get">
        {dados.empreendimentos.length > 1 && (
          <label className="grid gap-1 text-xs text-muted-foreground">
            Empreendimento
            <select name="empreendimento" defaultValue={emp.id} className={selectCls}>
              {dados.empreendimentos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {dados.empreendimentos.length <= 1 && <input type="hidden" name="empreendimento" value={emp.id} />}
        <label className="grid gap-1 text-xs text-muted-foreground">
          Etapa
          <select name="etapa" defaultValue={filtro.etapa ?? ""} className={selectCls}>
            <option value="">Todas</option>
            {(dados.estrutura ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Bloco/quadra
          <select name="bloco" defaultValue={filtro.bloco ?? ""} className={selectCls}>
            <option value="">Todos</option>
            {blocosDisponiveis.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Situação
          <select name="situacao" defaultValue={filtro.situacao ?? ""} className={selectCls}>
            <option value="">Todas</option>
            {SITUACOES_UNIDADE.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Número
          <input name="numero" defaultValue={filtro.numero ?? ""} placeholder="Ex.: 05" className={`${selectCls} w-28`} />
        </label>
        <Button type="submit" size="sm">
          Filtrar
        </Button>
        <Button type="button" size="sm" variant="ghost" asChild>
          <Link href={`?empreendimento=${emp.id}`}>Limpar</Link>
        </Button>
      </form>

      <div className="flex flex-wrap gap-3 text-xs">
        {SITUACOES_UNIDADE.map((s) => (
          <span key={s.id} className="flex items-center gap-1.5">
            <span className="size-3 rounded" style={{ background: s.cor }} /> {s.nome}
          </span>
        ))}
      </div>

      <GradeEspelho
        etapas={etapas}
        empreendimento={{ nome: emp.nome, cidade: emp.cidade, uf: emp.uf, statusObra: emp.statusObra, percentualObra: emp.percentualObra }}
        podeGerenciar={podeGerenciarEmpreendimentos(ctx)}
        tabela={tabela?.nome ?? null}
        perfil={perfil}
        base={PAINEIS[perfil].rota}
      />
    </div>
  );
}
