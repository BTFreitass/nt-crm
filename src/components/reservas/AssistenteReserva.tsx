"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { criarReservaAction } from "@/app/actions/reservas";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { formatarCpf, formatarMoeda, formatarTelefone } from "@/lib/format";
import { NOME_SITUACAO_UNIDADE } from "@/modules/empreendimentos/empreendimentos.regras";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EditorCondicao, num, paraSeries, type SerieForm } from "./EditorCondicao";

type Lead = { id: string; nome: string; cpf: string | null; telefone: string | null; pessoaId: string; mesmoEmpreendimento: boolean };
type Associado = { tipo: "CONJUGE" | "COMPOSITOR_RENDA" | "COCOMPRADOR"; nome: string; cpf: string; telefone: string };
const TIPO_ASSOC = { CONJUGE: "Cônjuge", COMPOSITOR_RENDA: "Compositor de renda", COCOMPRADOR: "Co-comprador" };
const PASSOS = ["Cliente", "Associados", "Condição", "Revisão"];
const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function AssistenteReserva({
  perfil,
  base,
  unidade,
  tabela,
  leads,
  preCadastros,
  corretores,
  leadInicial,
}: {
  perfil: Perfil;
  base: string;
  unidade: { id: string; numero: string; tipologia: string; situacao: keyof typeof NOME_SITUACAO_UNIDADE; local: string; empreendimentoId: string };
  tabela: { nome: string; valor: number; descontoMaximo: number; series: SerieForm[] } | null;
  leads: Lead[];
  preCadastros: { id: string; pessoaId: string; descricao: string }[];
  corretores: { id: string; nome: string }[] | null;
  leadInicial?: string;
}) {
  const router = useRouter();
  const [passo, setPasso] = useState(0);
  const [modoCliente, setModoCliente] = useState<"lead" | "novo">(leads.length ? "lead" : "novo");
  const [busca, setBusca] = useState("");
  const [leadId, setLeadId] = useState(leadInicial && leads.some((l) => l.id === leadInicial) ? leadInicial : "");
  const [pessoa, setPessoa] = useState({ nome: "", cpf: "", telefone: "", email: "" });
  const [corretorId, setCorretorId] = useState("");
  const [associados, setAssociados] = useState<Associado[]>([]);
  const [valor, setValor] = useState(tabela ? tabela.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "");
  const [series, setSeries] = useState<SerieForm[]>(tabela?.series ?? []);
  const [preCadastroId, setPreCadastroId] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  const leadSel = leads.find((l) => l.id === leadId);
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const dig = q.replace(/\D/g, "");
    return leads
      .filter((l) => !q || l.nome.toLowerCase().includes(q) || (dig.length >= 3 && ((l.cpf ?? "").includes(dig) || (l.telefone ?? "").includes(dig))))
      .sort((a, b) => Number(b.mesmoEmpreendimento) - Number(a.mesmoEmpreendimento))
      .slice(0, 30);
  }, [busca, leads]);
  const pcsDoCliente = preCadastros.filter((p) => leadSel && p.pessoaId === leadSel.pessoaId);
  const soma = series.reduce((a, s) => a + num(s.percentual), 0);

  if (unidade.situacao !== "DISPONIVEL") {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          A unidade {unidade.numero} está {NOME_SITUACAO_UNIDADE[unidade.situacao].toLowerCase()} e não pode ser reservada.
        </AlertDescription>
      </Alert>
    );
  }
  if (!tabela) {
    return (
      <Alert variant="destructive">
        <AlertDescription>A unidade {unidade.numero} não tem preço na tabela vigente. O gestor precisa cadastrar o preço antes da reserva.</AlertDescription>
      </Alert>
    );
  }

  function validarPasso(): string | null {
    if (passo === 0) {
      if (modoCliente === "lead" && !leadId) return "Escolha o lead do cliente.";
      if (modoCliente === "lead" && leadSel && !leadSel.cpf) return "Este lead não tem CPF. Preencha o CPF na aba Dados do lead ou cadastre o cliente como novo.";
      if (modoCliente === "novo" && (!pessoa.nome.trim() || !pessoa.cpf.trim() || !pessoa.telefone.trim())) return "Preencha nome, CPF e telefone do cliente.";
      if (corretores && modoCliente === "novo" && !corretorId) return "Escolha o corretor responsável.";
    }
    if (passo === 1 && associados.some((a) => a.nome.trim().length < 3)) return "Preencha o nome dos associados.";
    if (passo === 2) {
      if (num(valor) <= 0) return "Informe o valor negociado.";
      if (Math.abs(soma - 100) > 0.001) return "A soma da condição precisa dar 100%.";
    }
    return null;
  }

  function avancar() {
    const e = validarPasso();
    setErro(e);
    if (!e) setPasso(passo + 1);
  }

  function confirmar() {
    setErro(null);
    startTransition(async () => {
      const r = await executarAcaoSegura(() =>
        criarReservaAction(perfil, {
          unidadeId: unidade.id,
          leadId: modoCliente === "lead" ? leadId : undefined,
          pessoa: modoCliente === "novo" ? pessoa : undefined,
          corretorId: corretorId || undefined,
          preCadastroId: preCadastroId || undefined,
          associados,
          valorTotal: valor,
          series: paraSeries(series),
          observacoes,
        }),
      );
      if (!r.ok) return setErro(r.erro);
      toast.success("Reserva criada. O gestor foi avisado para aprovar.");
      router.push(`${base}/reservas/${r.data}`);
    });
  }

  return (
    <div className="grid gap-4">
      <div>
        <p className="text-sm text-muted-foreground">Nova reserva</p>
        <h1 className="text-2xl font-semibold">
          Unidade {unidade.numero} · {unidade.tipologia}
        </h1>
        <p className="text-sm text-muted-foreground">{unidade.local}</p>
      </div>

      <ol className="flex flex-wrap gap-2" aria-label="Passos">
        {PASSOS.map((p, i) => (
          <li key={p} className={cn("flex items-center gap-2 rounded-full border px-3 py-1 text-sm", i === passo && "border-primary bg-primary text-primary-foreground", i < passo && "border-green-600 text-green-700 dark:text-green-400")}>
            {i < passo ? <Check className="size-3.5" /> : <span className="text-xs">{i + 1}</span>} {p}
          </li>
        ))}
      </ol>

      {erro && (
        <Alert variant="destructive">
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{PASSOS[passo]}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {passo === 0 && (
            <>
              <div className="flex gap-2">
                <Button variant={modoCliente === "lead" ? "default" : "outline"} size="sm" onClick={() => setModoCliente("lead")} disabled={!leads.length}>
                  Cliente de um lead
                </Button>
                <Button variant={modoCliente === "novo" ? "default" : "outline"} size="sm" onClick={() => setModoCliente("novo")}>
                  Cliente novo
                </Button>
              </div>
              {modoCliente === "lead" ? (
                <div className="grid gap-2">
                  <Input placeholder="Buscar por nome, CPF ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar lead" />
                  <ul className="grid max-h-72 gap-1 overflow-y-auto">
                    {filtrados.map((l) => (
                      <li key={l.id}>
                        <button
                          type="button"
                          onClick={() => setLeadId(l.id)}
                          className={cn("flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-accent", l.id === leadId && "border-primary bg-primary/10")}
                        >
                          <span>
                            <span className="font-medium">{l.nome}</span>
                            <span className="block text-xs text-muted-foreground">
                              {formatarTelefone(l.telefone)} {l.cpf ? `· CPF ${formatarCpf(l.cpf)}` : "· sem CPF"}
                            </span>
                          </span>
                          {l.mesmoEmpreendimento && <span className="text-xs text-muted-foreground">interessado neste empreendimento</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["nome", "Nome completo"],
                      ["cpf", "CPF"],
                      ["telefone", "Telefone"],
                      ["email", "E-mail (opcional)"],
                    ] as const
                  ).map(([k, r]) => (
                    <div key={k} className="grid gap-1.5">
                      <Label htmlFor={`nr-${k}`}>{r}</Label>
                      <Input id={`nr-${k}`} value={pessoa[k]} onChange={(e) => setPessoa({ ...pessoa, [k]: e.target.value })} />
                    </div>
                  ))}
                </div>
              )}
              {corretores && (
                <div className="grid gap-1.5 sm:w-1/2">
                  <Label htmlFor="nr-corretor">Corretor responsável {modoCliente === "lead" && "(vazio = o do lead)"}</Label>
                  <select id="nr-corretor" className={sel} value={corretorId} onChange={(e) => setCorretorId(e.target.value)}>
                    <option value="">{modoCliente === "lead" ? "Corretor do lead" : "Selecione…"}</option>
                    {corretores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {passo === 1 && (
            <>
              <p className="text-sm text-muted-foreground">Cônjuge, compositores de renda ou co-compradores (opcional).</p>
              {associados.map((a, i) => (
                <div key={i} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[10rem_1fr_10rem_10rem_auto]">
                  <select className={sel} value={a.tipo} onChange={(e) => setAssociados(associados.map((x, j) => (j === i ? { ...x, tipo: e.target.value as Associado["tipo"] } : x)))} aria-label="Tipo">
                    {Object.entries(TIPO_ASSOC).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <Input placeholder="Nome" value={a.nome} onChange={(e) => setAssociados(associados.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} aria-label="Nome do associado" />
                  <Input placeholder="CPF" value={a.cpf} onChange={(e) => setAssociados(associados.map((x, j) => (j === i ? { ...x, cpf: e.target.value } : x)))} aria-label="CPF do associado" />
                  <Input placeholder="Telefone" value={a.telefone} onChange={(e) => setAssociados(associados.map((x, j) => (j === i ? { ...x, telefone: e.target.value } : x)))} aria-label="Telefone do associado" />
                  <Button variant="ghost" size="icon" aria-label="Remover associado" onClick={() => setAssociados(associados.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="w-fit" onClick={() => setAssociados([...associados, { tipo: "CONJUGE", nome: "", cpf: "", telefone: "" }])} disabled={associados.length >= 5}>
                <Plus /> Associado
              </Button>
            </>
          )}

          {passo === 2 && (
            <>
              <p className="text-sm text-muted-foreground">Tabela {tabela.nome}. Você pode ajustar a condição de pagamento.</p>
              <EditorCondicao valorTabela={tabela.valor} descontoMaximo={tabela.descontoMaximo} valor={valor} setValor={setValor} series={series} setSeries={setSeries} />
              {pcsDoCliente.length > 0 && (
                <div className="grid gap-1.5 sm:w-1/2">
                  <Label htmlFor="nr-pc">Pré-cadastro aprovado</Label>
                  <select id="nr-pc" className={sel} value={preCadastroId} onChange={(e) => setPreCadastroId(e.target.value)}>
                    <option value="">Nenhum</option>
                    {pcsDoCliente.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.descricao}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="nr-obs">Observações</Label>
                <Textarea id="nr-obs" rows={2} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
              </div>
            </>
          )}

          {passo === 3 && (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Cliente</dt>
                <dd className="font-medium">{modoCliente === "lead" ? leadSel?.nome : pessoa.nome}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Unidade</dt>
                <dd>
                  {unidade.numero} · {unidade.local}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Valor</dt>
                <dd className="font-semibold">{formatarMoeda(num(valor))}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Associados</dt>
                <dd>{associados.length ? associados.map((a) => `${a.nome} (${TIPO_ASSOC[a.tipo]})`).join(", ") : "nenhum"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">Condição</dt>
                <dd>{series.map((s) => `${s.percentual}% em ${s.parcelas}x`).join(" · ")}</dd>
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">Ao confirmar, a unidade fica reservada e o gestor recebe o pedido de aprovação.</p>
            </dl>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="ghost" onClick={() => (passo === 0 ? router.back() : setPasso(passo - 1))}>
          <ChevronLeft /> {passo === 0 ? "Cancelar" : "Voltar"}
        </Button>
        {passo < 3 ? (
          <Button onClick={avancar}>
            Avançar <ChevronRight />
          </Button>
        ) : (
          <Button onClick={confirmar} disabled={pendente}>
            {pendente && <Loader2 className="animate-spin" />} Confirmar reserva
          </Button>
        )}
      </div>
    </div>
  );
}
