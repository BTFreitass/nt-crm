"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { PLANOS_SAAS } from "@/modules/saas/planos.regras";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cadastrarEmpresaAction } from "./actions";

export function FormCadastroEmpresa({
  codigoIndicacaoInicial,
  nomeIndicadora,
}: {
  codigoIndicacaoInicial?: string;
  nomeIndicadora?: string | null;
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [tipoEmpresa, setTipoEmpresa] = useState("IMOBILIARIA");
  const [plano, setPlano] = useState("teste");
  const [nomeGestor, setNomeGestor] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [senha, setSenha] = useState("");
  const [aceiteTermos, setAceiteTermos] = useState(false);
  const [codigoIndicacao, setCodigoIndicacao] = useState(codigoIndicacaoInicial ?? "");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setErro(null);
      const r = await cadastrarEmpresaAction({
        nomeEmpresa,
        tipoEmpresa,
        plano,
        nomeGestor,
        email,
        telefone,
        senha,
        aceiteTermos,
        codigoIndicacao: codigoIndicacao.trim() || undefined,
      });
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      router.push(r.data.destino);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Criar conta para sua empresa</CardTitle>
        <CardDescription>Comece gratuitamente com 14 dias de avaliação e todos os 6 painéis liberados.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} className="grid gap-3.5">
          {nomeIndicadora && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              🎁 Indicação de <strong>{nomeIndicadora}</strong> aplicada ao seu cadastro!
            </div>
          )}
          {erro && (
            <Alert variant="destructive">
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="cad-empresa">Nome da empresa</Label>
            <Input
              id="cad-empresa"
              value={nomeEmpresa}
              onChange={(e) => setNomeEmpresa(e.target.value)}
              placeholder="Ex.: Horizonte Imóveis"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="cad-tipo">Segmento</Label>
              <select
                id="cad-tipo"
                value={tipoEmpresa}
                onChange={(e) => setTipoEmpresa(e.target.value)}
                className="flex h-9 rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="IMOBILIARIA">Imobiliária</option>
                <option value="INCORPORADORA">Incorporadora</option>
                <option value="CORRESPONDENTE">Correspondente</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cad-plano">Plano inicial</Label>
              <select
                id="cad-plano"
                value={plano}
                onChange={(e) => setPlano(e.target.value)}
                className="flex h-9 rounded-md border bg-background px-2.5 text-sm"
              >
                {PLANOS_SAAS.map((p) => (
                  <option key={p.codigo} value={p.codigo}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cad-nome">Seu nome (administrador)</Label>
            <Input id="cad-nome" value={nomeGestor} onChange={(e) => setNomeGestor(e.target.value)} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cad-email">E-mail de acesso</Label>
            <Input id="cad-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="cad-tel">Telefone (opcional)</Label>
              <Input id="cad-tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(79) 99999-0000" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cad-senha">Senha (mín. 8)</Label>
              <Input id="cad-senha" type="password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cad-ref">Código de indicação (opcional)</Label>
            <Input
              id="cad-ref"
              value={codigoIndicacao}
              onChange={(e) => setCodigoIndicacao(e.target.value.toUpperCase())}
              placeholder="Ex.: VIRTUS-AB12 (opcional)"
            />
          </div>
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={aceiteTermos}
              onChange={(e) => setAceiteTermos(e.target.checked)}
              className="mt-0.5"
              required
            />
            <span>
              Li e aceito os{" "}
              <Link href="/termos" target="_blank" className="text-primary hover:underline">
                Termos de Uso
              </Link>{" "}
              e a{" "}
              <Link href="/privacidade" target="_blank" className="text-primary hover:underline">
                Política de Privacidade (LGPD)
              </Link>
              .
            </span>
          </label>
          <Button type="submit" disabled={pendente || !aceiteTermos} className="mt-1">
            {pendente && <Loader2 className="animate-spin" />} Criar empresa e entrar
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Já tem conta?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Entrar
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
