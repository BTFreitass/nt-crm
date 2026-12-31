"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { atualizarPreCadastroAction, parecerAction } from "@/app/actions/precadastros";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { BANCOS } from "@/modules/precadastros/precadastros.schema";
import { mascaraMoeda } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";
type Dados = { correspondenteId: string; rendaComprovada: string; fgts: string; entradaDisponivel: string; banco: string; observacoes: string };
type Parecer = { valorAvaliacao: string; valorFinanciamento: string; subsidio: string; prazoMeses: string; taxaJuros: string; parecer: string };

export function FormsPreCadastro({
  perfil,
  id,
  dados,
  parecer,
  correspondentes,
  podeParecer,
}: {
  perfil: Perfil;
  id: string;
  dados: Dados;
  parecer: Parecer;
  correspondentes: { id: string; razaoSocial: string }[];
  podeParecer: boolean;
}) {
  const router = useRouter();
  const [d, setD] = useState(dados);
  const [p, setP] = useState(parecer);
  const [pendente, startTransition] = useTransition();
  const rodar = (fn: () => Promise<{ ok: true } | { ok: false; erro: string }>, msg: string) =>
    startTransition(async () => {
      const r = await executarAcaoSegura(async () => {
        const res = await fn();
        return res.ok ? { ok: true as const, data: undefined } : res;
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success(msg);
      router.refresh();
    });
  const campo = <T extends Record<string, string>>(
    obj: T,
    set: (v: T) => void,
    k: keyof T & string,
    rotulo: string,
    props: React.ComponentProps<typeof Input> = {},
    ehMoeda = false,
  ) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`pc-${k}`}>{rotulo}</Label>
      <Input
        id={`pc-${k}`}
        value={obj[k]}
        onChange={(e) => set({ ...obj, [k]: ehMoeda ? mascaraMoeda(e.target.value) : e.target.value })}
        {...props}
      />
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados do cliente para o crédito</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {campo(d, setD, "rendaComprovada", "Renda comprovada (R$)", { inputMode: "numeric", placeholder: "0,00" }, true)}
            {campo(d, setD, "fgts", "FGTS (R$)", { inputMode: "numeric", placeholder: "0,00" }, true)}
            {campo(d, setD, "entradaDisponivel", "Entrada disponível (R$)", { inputMode: "numeric", placeholder: "0,00" }, true)}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pc-corr">Correspondente</Label>
              <select id="pc-corr" className={sel} value={d.correspondenteId} onChange={(e) => setD({ ...d, correspondenteId: e.target.value })}>
                <option value="">Selecione…</option>
                {correspondentes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razaoSocial}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pc-banco">Banco</Label>
              <select id="pc-banco" className={sel} value={d.banco} onChange={(e) => setD({ ...d, banco: e.target.value })}>
                <option value="">—</option>
                {[...new Set([...(d.banco ? [d.banco] : []), ...BANCOS])].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pc-obs">Observações</Label>
            <Textarea id="pc-obs" rows={3} value={d.observacoes} onChange={(e) => setD({ ...d, observacoes: e.target.value })} />
          </div>
          <Button className="w-fit" disabled={pendente} onClick={() => rodar(() => atualizarPreCadastroAction(perfil, id, d), "Dados salvos.")}>
            Salvar dados
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parecer do crédito</CardTitle>
          {!podeParecer && <p className="text-xs text-muted-foreground">Preenchido pelo correspondente ou pelo gestor.</p>}
        </CardHeader>
        <CardContent className="grid gap-3">
          <fieldset disabled={!podeParecer} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              {campo(p, setP, "valorAvaliacao", "Avaliação do imóvel (R$)", { inputMode: "numeric", placeholder: "0,00" }, true)}
              {campo(p, setP, "valorFinanciamento", "Financiamento (R$)", { inputMode: "numeric", placeholder: "0,00" }, true)}
              {campo(p, setP, "subsidio", "Subsídio (R$)", { inputMode: "numeric", placeholder: "0,00" }, true)}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {campo(p, setP, "prazoMeses", "Prazo (meses)", { inputMode: "numeric" })}
              {campo(p, setP, "taxaJuros", "Taxa de juros (% a.a.)", { inputMode: "decimal" })}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pc-parecer">Parecer</Label>
              <Textarea id="pc-parecer" rows={3} value={p.parecer} onChange={(e) => setP({ ...p, parecer: e.target.value })} />
            </div>
          </fieldset>
          {podeParecer && (
            <Button className="w-fit" disabled={pendente} onClick={() => rodar(() => parecerAction(perfil, id, p), "Parecer salvo.")}>
              Salvar parecer
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
