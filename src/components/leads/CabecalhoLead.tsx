"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlarmClock, ArrowRightLeft, FolderOpen, ListChecks, Mail, MessageCircle, Phone, ShieldCheck, ThumbsDown, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { moverLeadAction } from "@/app/actions/workflow";
import { anonimizarLeadLgpdAction, excluirLeadAction, marcarPerdidoAction, transferirLeadAction } from "@/app/actions/leads";
import { gerarCadenciaLeadAction } from "@/app/actions/cadencia";
import { formatarData, formatarDataHora, formatarTelefone, linkWhatsApp } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BotaoPreCadastro } from "./BotaoPreCadastro";

type Lead = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  score: number;
  tags: string[];
  situacaoId: string;
  situacao: { nome: string; cor: string };
  corretor: string | null;
  corretorId: string | null;
  imobiliaria: string | null;
  empreendimento: string | null;
  tipoImovel?: string | null;
  origem: string;
  criadoEm: string;
  vencimentoEm: string | null;
  motivoPerda: string | null;
};

const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function CabecalhoLead({
  perfil,
  lead,
  situacoes,
  corretores,
  agora,
  base,
  renda,
  preCadastroId,
  podeExcluir = false,
}: {
  perfil: Perfil;
  agora: number;
  base: string;
  renda: string;
  preCadastroId?: string | null;
  podeExcluir?: boolean;
  lead: Lead;
  situacoes: { id: string; nome: string; cor: string; cancela: boolean }[];
  corretores: { id: string; nome: string }[] | null;
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [dialogo, setDialogo] = useState<"perdido" | "transferir" | "excluir" | "anonimizar" | null>(null);
  const [motivo, setMotivo] = useState("");
  const [novoCorretor, setNovoCorretor] = useState("");
  const wa = linkWhatsApp(lead.telefone, `Olá, ${lead.nome.split(" ")[0]}!`);
  const vencido = lead.vencimentoEm && new Date(lead.vencimentoEm).getTime() < agora;

  function rodar(fn: () => Promise<{ ok: true } | { ok: false; erro: string }>, msg: string) {
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.erro);
      toast.success(msg);
      setDialogo(null);
      router.refresh();
    });
  }

  function mudarSituacao(id: string) {
    const s = situacoes.find((x) => x.id === id);
    if (s?.cancela) return setDialogo("perdido");
    rodar(() => moverLeadAction(perfil, lead.id, id), `Movido para ${s?.nome}.`);
  }

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h1 className="text-2xl font-semibold">{lead.nome}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <StatusBadge nome={lead.situacao.nome} cor={lead.situacao.cor} />
              <span className="font-semibold" title="Score do lead">
                Score {lead.score}%
              </span>
              {vencido && (
                <span className="flex items-center gap-1 text-xs text-destructive">
                  <AlarmClock className="size-3.5" /> prazo vencido em {formatarDataHora(lead.vencimentoEm)}
                </span>
              )}
              {lead.tags.map((t) => (
                <Badge key={t} variant="secondary">
                  {t}
                </Badge>
              ))}
            </div>
            {lead.motivoPerda && <p className="text-sm text-destructive">Motivo da perda: {lead.motivoPerda}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {wa && (
              <Button asChild variant="outline" size="sm">
                <a href={wa} target="_blank" rel="noreferrer">
                  <MessageCircle className="text-green-600" /> WhatsApp
                </a>
              </Button>
            )}
            {lead.telefone && (
              <Button asChild variant="outline" size="sm">
                <a href={`tel:${lead.telefone}`}>
                  <Phone /> Ligar
                </a>
              </Button>
            )}
            {lead.email && (
              <Button asChild variant="outline" size="sm">
                <a href={`mailto:${lead.email}`}>
                  <Mail /> E-mail
                </a>
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Contato</p>
            <p>{formatarTelefone(lead.telefone)}</p>
            {lead.email && <p className="truncate text-muted-foreground">{lead.email}</p>}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Interesse</p>
            <p>
              {lead.empreendimento ?? "—"}
              {lead.tipoImovel && (
                <Badge variant="outline" className="ml-2 text-[10px]">
                  {lead.tipoImovel}
                </Badge>
              )}
            </p>
            <p className="text-muted-foreground">
              {lead.origem} · desde {formatarData(lead.criadoEm)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Responsáveis</p>
            <p>{lead.corretor ?? "Sem corretor"}</p>
            {lead.imobiliaria && <p className="text-muted-foreground">{lead.imobiliaria}</p>}
          </div>
          <div className="grid gap-1">
            <Label htmlFor="situacao" className="text-xs text-muted-foreground">
              Situação
            </Label>
            <select id="situacao" className={sel} value={lead.situacaoId} disabled={pendente} onChange={(e) => mudarSituacao(e.target.value)}>
              {situacoes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t pt-3">
          {preCadastroId && (
            <Button asChild size="sm">
              <Link href={`${base}/pre-cadastros/${preCadastroId}`}>
                <FolderOpen className="size-4" /> Abrir pasta / Falar com Correspondente
              </Link>
            </Button>
          )}
          {perfil !== "CORRESPONDENTE" && perfil !== "CONSORCIO" && (
            <BotaoPreCadastro perfil={perfil} base={base} leadId={lead.id} renda={renda} />
          )}
          {perfil !== "CORRESPONDENTE" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pendente}
              title="Cria automaticamente tarefas programadas D+0, D+1, D+3 e D+7 na agenda deste lead"
              onClick={() =>
                startTransition(async () => {
                  const r = await gerarCadenciaLeadAction(perfil, lead.id);
                  if (!r.ok) return void toast.error(r.erro);
                  toast.success(`Cadência criada (${r.data} tarefa(s) D+0 a D+7 na agenda).`);
                  router.refresh();
                })
              }
            >
              <ListChecks className="size-4 text-primary" /> Gerar cadência
            </Button>
          )}
          {corretores && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setNovoCorretor(lead.corretorId ?? "");
                setDialogo("transferir");
              }}
            >
              <ArrowRightLeft /> Transferir
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="text-destructive"
            onClick={() => {
              setMotivo("");
              setDialogo("perdido");
            }}
          >
            <ThumbsDown /> Marcar como perdido
          </Button>
          {podeExcluir && (
            <div className="ml-auto flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialogo("anonimizar")}
                title="Anonimizar dados pessoais do titular conforme LGPD Art. 18"
              >
                <ShieldCheck className="size-4 text-primary" /> Anonimizar (LGPD)
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDialogo("excluir")}
              >
                <Trash2 className="size-4" /> Excluir lead
              </Button>
            </div>
          )}
        </div>
      </CardContent>

      <Dialog open={dialogo === "anonimizar"} onOpenChange={(o) => !o && setDialogo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Anonimizar dados pessoais (LGPD)?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Os dados pessoais identificáveis de <strong className="text-foreground">{lead.nome}</strong> (nome, CPF, e-mail, telefone, endereço, nascimento e cônjuge) serão removidos de forma irreversível, preservando o histórico financeiro e fiscal (LGPD Art. 18).
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogo(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={pendente}
              onClick={() =>
                rodar(() => anonimizarLeadLgpdAction(perfil, lead.id), "Dados pessoais anonimizados conforme LGPD.")
              }
            >
              Confirmar anonimização
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo === "excluir"} onOpenChange={(o) => !o && setDialogo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir lead definitivamente?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Esta ação apagará o lead <strong className="text-foreground">{lead.nome}</strong>, suas tarefas, interações e pré-cadastros sem reserva. Não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogo(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={pendente}
              onClick={() =>
                startTransition(async () => {
                  const r = await excluirLeadAction(perfil, lead.id);
                  if (!r.ok) return void toast.error(r.erro);
                  toast.success("Lead excluído.");
                  setDialogo(null);
                  router.push(`${base}/leads`);
                })
              }
            >
              Confirmar exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo === "perdido"} onOpenChange={(o) => !o && setDialogo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Marcar como perdido</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="motivo">Motivo da perda</Label>
            <Input id="motivo" autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: sem renda para financiar" />
          </div>
          <DialogFooter>
            <Button variant="destructive" disabled={pendente || motivo.trim().length < 3} onClick={() => rodar(() => marcarPerdidoAction(perfil, lead.id, motivo), "Lead marcado como perdido.")}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo === "transferir"} onOpenChange={(o) => !o && setDialogo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transferir lead</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="corretor">Novo corretor</Label>
            <select id="corretor" className={sel} value={novoCorretor} onChange={(e) => setNovoCorretor(e.target.value)}>
              <option value="">Selecione…</option>
              {corretores?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button
              disabled={pendente || !novoCorretor || novoCorretor === lead.corretorId}
              onClick={() => rodar(() => transferirLeadAction(perfil, lead.id, novoCorretor), "Lead transferido.")}
            >
              Transferir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
