"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, ExternalLink, FileSignature, Plus, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { criarPedidoAssinaturaAction, revogarPedidoAssinaturaAction } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

interface AssinaturaUI {
  id: string;
  token: string;
  titulo: string;
  signatarioNome: string;
  signatarioEmail: string | null;
  status: string;
  hashSha256: string;
  assinadoEm: string | null;
  criadoEm: string;
}

export function PainelAssinaturas({ documentos }: { documentos: AssinaturaUI[] }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [titulo, setTitulo] = useState("");
  const [signatarioNome, setSignatarioNome] = useState("");
  const [signatarioEmail, setSignatarioEmail] = useState("");
  const [signatarioCpf, setSignatarioCpf] = useState("");
  const [revogando, setRevogando] = useState<AssinaturaUI | null>(null);
  const [conteudoTexto, setConteudoTexto] = useState(
    "AUTORIZAÇÃO DE INTERMEDIAÇÃO / PROPOSTA DE COMPRA\n\nPelo presente instrumento, o signatário confirma a veracidade dos dados informados e concorda com as condições comerciais descritas nesta proposta, com registro eletrônico de data, hora, IP e integridade SHA-256.",
  );

  function copiarLink(token: string) {
    const url = `${window.location.origin}/assinar/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link de assinatura copiado! Envie no WhatsApp do cliente.");
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await criarPedidoAssinaturaAction(fd);
      if (!res.ok) return void toast.error(res.erro);
      toast.success("Documento criado! Link de assinatura pronto para envio.");
      setTitulo("");
      setSignatarioNome("");
      setSignatarioEmail("");
      setSignatarioCpf("");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <FileSignature className="size-6 text-primary" />
          Assinatura Eletrônica Nativa
        </h1>
        <p className="text-sm text-muted-foreground">
          Envie contratos, propostas e autorizações de venda para assinatura digital no celular — sem pagar por envelope, com auditoria SHA-256 + IP.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle className="text-base">Novo documento para assinatura</CardTitle>
            <CardDescription>Gere um link exclusivo para o comprador ou proprietário assinar.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3">
              <div className="grid gap-1">
                <Label className="text-xs">Título do documento *</Label>
                <Input
                  name="titulo"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ex.: Proposta Unid. 201 · Residencial Vila Nova"
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Nome do signatário *</Label>
                <Input
                  name="signatarioNome"
                  required
                  value={signatarioNome}
                  onChange={(e) => setSignatarioNome(e.target.value)}
                  placeholder="Nome completo do cliente"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1">
                  <Label className="text-xs">E-mail (opcional)</Label>
                  <Input
                    name="signatarioEmail"
                    type="email"
                    value={signatarioEmail}
                    onChange={(e) => setSignatarioEmail(e.target.value)}
                    placeholder="cliente@email.com"
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">CPF (opcional)</Label>
                  <Input
                    name="signatarioCpf"
                    value={signatarioCpf}
                    onChange={(e) => setSignatarioCpf(e.target.value)}
                    placeholder="000.000.000-00"
                  />
                </div>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Texto / Cláusulas do documento *</Label>
                <textarea
                  name="conteudoTexto"
                  rows={6}
                  required
                  value={conteudoTexto}
                  onChange={(e) => setConteudoTexto(e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs"
                />
              </div>
              <Button type="submit" disabled={pendente} className="gap-1.5">
                <Plus className="size-4" /> Gerar link de assinatura
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid content-start gap-3 lg:col-span-7">
          {documentos.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhum documento enviado para assinatura ainda.
              </CardContent>
            </Card>
          ) : (
            documentos.map((d) => (
              <Card key={d.id}>
                <CardContent className="grid gap-2 py-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{d.titulo}</p>
                      <p className="text-xs text-muted-foreground">
                        Signatário: <strong>{d.signatarioNome}</strong>
                        {d.signatarioEmail ? ` · ${d.signatarioEmail}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant={d.status === "ASSINADO" ? "default" : "secondary"}
                      className={d.status === "ASSINADO" ? "gap-1 bg-emerald-600" : ""}
                    >
                      {d.status === "ASSINADO" && <CheckCircle2 className="size-3" />}
                      {d.status}
                    </Badge>
                  </div>
                  <p className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                    <ShieldCheck className="size-3.5 text-emerald-600" />
                    SHA-256: {d.hashSha256.slice(0, 24)}…
                    {d.assinadoEm && ` · Assinado em ${new Date(d.assinadoEm).toLocaleString("pt-BR")}`}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => copiarLink(d.token)}>
                      <Copy className="size-3.5" /> Copiar link
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="h-7 gap-1 text-xs">
                      <Link href={`/assinar/${d.token}`} target="_blank">
                        <ExternalLink className="size-3.5" /> Abrir / Comprovante
                      </Link>
                    </Button>
                    {d.status === "PENDENTE" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pendente}
                        className="h-7 gap-1 text-xs text-destructive hover:text-destructive"
                        onClick={() => setRevogando(d)}
                      >
                        <XCircle className="size-3.5" /> Revogar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
      <DialogoConfirmacao
        aberto={Boolean(revogando)}
        onFechar={() => setRevogando(null)}
        titulo="Revogar link de assinatura?"
        descricao={`O link do documento "${revogando?.titulo ?? ""}" para ${revogando?.signatarioNome ?? ""} deixará de aceitar assinatura.`}
        rotuloConfirmar="Revogar link"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!revogando) return;
          const alvo = revogando;
          startTransition(async () => {
            const r = await revogarPedidoAssinaturaAction(alvo.id);
            setRevogando(null);
            if (!r.ok) return void toast.error(r.erro);
            toast.success("Link de assinatura revogado.");
            router.refresh();
          });
        }}
      />
    </div>
  );
}
