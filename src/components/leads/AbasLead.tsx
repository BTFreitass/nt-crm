"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { concluirTarefaAction, criarTarefaAction, registrarInteracaoAction } from "@/app/actions/leads";
import { formatarDataHora } from "@/lib/format";
import { parseValorMonetario } from "@/lib/numero";
import { cn } from "@/lib/utils";
import { Timeline, TIPOS_INTERACAO, type ItemTimeline } from "@/components/shared/Timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { FormLead, type ValoresLead } from "./FormLead";
import { SimuladorMcmvCard } from "@/components/financiamento/SimuladorMcmvCard";
import { TermosVisitaLead } from "@/components/visitas/TermosVisitaLead";

type Tarefa = { id: string; titulo: string; tipo: string; dataHora: string; prioridade: "BAIXA" | "MEDIA" | "ALTA"; concluida: boolean; responsavel: string };
type Hist = { id: string; campo: string; antes: string | null; depois: string | null; usuario: string; criadoEm: string };

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";
const TIPOS_REGISTRO = ["ANOTACAO", "WHATSAPP", "LIGACAO", "EMAIL", "VISITA", "SMS"] as const;
const PRIORIDADE = { BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta" };
const TIPOS_TAREFA = { REUNIAO: "Reunião", TAREFA: "Tarefa", VISITA: "Visita", LIGACAO: "Ligação", WHATSAPP: "WhatsApp", EMAIL: "E-mail" };

export function AbasLead(props: {
  perfil: Perfil;
  base: string;
  abaInicial?: string;
  leadId: string;
  hoje: string;
  agora: number;
  usuarioId: string;
  responsaveis: { id: string; nome: string }[];
  empreendimentos: { id: string; nome: string }[];
  dados: ValoresLead;
  interacoes: ItemTimeline[];
  tarefas: Tarefa[];
  historico: Hist[];
}) {
  const { perfil, leadId } = props;
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [tipo, setTipo] = useState<(typeof TIPOS_REGISTRO)[number]>("ANOTACAO");
  const [texto, setTexto] = useState("");
  const [anexo, setAnexo] = useState("");
  const [t, setT] = useState({ titulo: "", tipo: "TAREFA", dia: props.hoje, hora: "10:00", prioridade: "MEDIA", responsavelId: "" });
  const abertas = props.tarefas.filter((x) => !x.concluida).length;

  function rodar(fn: () => Promise<{ ok: true } | { ok: false; erro: string }>, msg: string, depois?: () => void) {
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.erro);
      toast.success(msg);
      depois?.();
      router.refresh();
    });
  }

  const empNome = props.empreendimentos.find((e) => e.id === props.dados.empreendimentoId)?.nome ?? null;
  const rendaParsed = props.dados.rendaFamiliar ? parseValorMonetario(props.dados.rendaFamiliar) : NaN;
  const rendaNum = Number.isFinite(rendaParsed) && rendaParsed > 0 ? rendaParsed : null;

  return (
    <Tabs defaultValue={["atividades", "dados", "simulador", "visitas", "tarefas", "historico"].includes(props.abaInicial ?? "") ? props.abaInicial : "atividades"}>
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="atividades">Atividades</TabsTrigger>
        <TabsTrigger value="dados">Dados</TabsTrigger>
        <TabsTrigger value="simulador">Simulador Caixa</TabsTrigger>
        <TabsTrigger value="visitas">Termo de Visita</TabsTrigger>
        <TabsTrigger value="tarefas">Tarefas{abertas > 0 && ` (${abertas})`}</TabsTrigger>
        <TabsTrigger value="historico">Histórico</TabsTrigger>
      </TabsList>

      <TabsContent value="atividades" forceMount className="data-[state=inactive]:hidden">
        <Card>
          <CardContent className="grid gap-6">
            <form
              className="grid gap-3 rounded-lg border p-3"
              onSubmit={(e) => {
                e.preventDefault();
                rodar(() => registrarInteracaoAction(perfil, leadId, { tipo, texto, anexoUrl: anexo }), `${TIPOS_INTERACAO[tipo].nome} registrada.`, () => {
                  setTexto("");
                  setAnexo("");
                });
              }}
            >
              <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Tipo de interação">
                {TIPOS_REGISTRO.map((k) => {
                  const Icone = TIPOS_INTERACAO[k].icone;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={tipo === k}
                      onClick={() => setTipo(k)}
                      className={cn("flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs", tipo === k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent")}
                    >
                      <Icone className="size-3.5" /> {TIPOS_INTERACAO[k].nome}
                    </button>
                  );
                })}
              </div>
              <Textarea aria-label="Descrição da interação" rows={3} placeholder="O que aconteceu?" value={texto} onChange={(e) => setTexto(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Input className="flex-1" placeholder="Link de anexo (opcional)" value={anexo} onChange={(e) => setAnexo(e.target.value)} aria-label="Link de anexo" />
                <Button type="submit" disabled={pendente || texto.trim().length < 2}>
                  {pendente && <Loader2 className="animate-spin" />} Registrar
                </Button>
              </div>
            </form>
            <Timeline itens={props.interacoes} />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="dados" forceMount className="data-[state=inactive]:hidden">
        <Card>
          <CardContent>
            <FormLead perfil={perfil} base={props.base} modo="editar" leadId={leadId} inicial={props.dados} empreendimentos={props.empreendimentos} />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="simulador">
        <SimuladorMcmvCard
          perfil={perfil}
          leadId={leadId}
          clienteNome={props.dados.nome ?? "Cliente"}
          clienteTelefone={props.dados.telefone}
          empreendimentoNome={empNome}
          rendaInicial={rendaNum}
          cotistaFgtsInicial={props.dados.tem3AnosCarteira === "Sim"}
        />
      </TabsContent>

      <TabsContent value="visitas">
        <TermosVisitaLead
          perfil={perfil}
          leadId={leadId}
          clienteNome={props.dados.nome ?? "Cliente"}
          clienteCpf={props.dados.cpf}
          clienteTelefone={props.dados.telefone}
          empreendimentoInicial={empNome}
        />
      </TabsContent>

      <TabsContent value="tarefas" forceMount className="data-[state=inactive]:hidden">
        <Card>
          <CardContent className="grid gap-5">
            <form
              className="grid gap-3 rounded-lg border p-3 sm:grid-cols-6"
              onSubmit={(e) => {
                e.preventDefault();
                rodar(() => criarTarefaAction(perfil, leadId, t), t.tipo === "VISITA" ? "Visita agendada." : "Tarefa criada.", () => setT({ ...t, titulo: "" }));
              }}
            >
              <div className="grid gap-1 sm:col-span-2">
                <Label htmlFor="t-titulo" className="text-xs">
                  Título
                </Label>
                <Input id="t-titulo" value={t.titulo} onChange={(e) => setT({ ...t, titulo: e.target.value })} placeholder="Ex.: Visita ao decorado" />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="t-tipo" className="text-xs">
                  Tipo
                </Label>
                <select id="t-tipo" className={sel} value={t.tipo} onChange={(e) => setT({ ...t, tipo: e.target.value })}>
                  {Object.entries(TIPOS_TAREFA).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="t-dia" className="text-xs">
                  Data
                </Label>
                <Input id="t-dia" type="date" value={t.dia} onChange={(e) => setT({ ...t, dia: e.target.value })} />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="t-hora" className="text-xs">
                  Hora
                </Label>
                <Input id="t-hora" type="time" value={t.hora} onChange={(e) => setT({ ...t, hora: e.target.value })} />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="t-prio" className="text-xs">
                  Prioridade
                </Label>
                <select id="t-prio" className={sel} value={t.prioridade} onChange={(e) => setT({ ...t, prioridade: e.target.value })}>
                  {Object.entries(PRIORIDADE).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              {props.responsaveis.length > 0 && (
                <div className="grid gap-1 sm:col-span-2">
                  <Label htmlFor="t-resp" className="text-xs">
                    Responsável
                  </Label>
                  <select id="t-resp" className={sel} value={t.responsavelId} onChange={(e) => setT({ ...t, responsavelId: e.target.value })}>
                    <option value="">Eu mesmo</option>
                    {props.responsaveis.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex items-end sm:col-span-6">
                <Button type="submit" disabled={pendente || t.titulo.trim().length < 2}>
                  <CalendarPlus /> {t.tipo === "VISITA" ? "Agendar visita" : "Criar tarefa"}
                </Button>
              </div>
            </form>
            {props.tarefas.length === 0 && <p className="text-center text-sm text-muted-foreground">Nenhuma tarefa.</p>}
            <ul className="grid gap-2">
              {props.tarefas.map((x) => {
                const atrasada = !x.concluida && new Date(x.dataHora).getTime() < props.agora;
                return (
                  <li key={x.id} className="flex items-center gap-3 rounded-md border p-2.5">
                    <Checkbox
                      checked={x.concluida}
                      aria-label={`Concluir ${x.titulo}`}
                      onCheckedChange={(v) => rodar(() => concluirTarefaAction(perfil, x.id, !!v), v ? "Tarefa concluída." : "Tarefa reaberta.")}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-sm font-medium", x.concluida && "text-muted-foreground line-through")}>{x.titulo}</p>
                      <p className={cn("text-xs text-muted-foreground", atrasada && "text-destructive")}>
                        {TIPOS_TAREFA[x.tipo as keyof typeof TIPOS_TAREFA] ?? x.tipo} · {formatarDataHora(x.dataHora)} · {x.responsavel}
                        {atrasada && " · atrasada"}
                      </p>
                    </div>
                    <Badge variant={x.prioridade === "ALTA" ? "destructive" : "secondary"}>{PRIORIDADE[x.prioridade]}</Badge>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="historico">
        <Card>
          <CardContent>
            {props.historico.length === 0 && <p className="text-center text-sm text-muted-foreground">Sem histórico.</p>}
            <ul className="grid gap-2 text-sm">
              {props.historico.map((h) => (
                <li key={h.id} className="flex flex-wrap gap-x-2 border-b pb-2 last:border-0">
                  <span className="text-muted-foreground">{formatarDataHora(h.criadoEm)}</span>
                  <span className="font-medium">{h.usuario}</span>
                  <span>
                    {h.campo}
                    {h.antes !== null && (
                      <>
                        : <span className="text-muted-foreground line-through">{h.antes}</span>
                      </>
                    )}
                    {h.depois !== null && <> → {h.depois}</>}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
