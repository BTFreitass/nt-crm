"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck } from "lucide-react";
import type { z } from "zod";
import { loginSchema } from "@/modules/auth/auth.schema";
import { loginAction } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function FormLogin({ voltar, senhaAlterada }: { voltar?: string; senhaAlterada?: boolean }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pedir2fa, setPedir2fa] = useState(false);
  const [pendente, startTransition] = useTransition();
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", senha: "", codigoTotp: "" },
  });

  const enviar = form.handleSubmit((dados) =>
    startTransition(async () => {
      setErro(null);
      const r = await loginAction(dados, voltar);
      if (!r.ok) return setErro(r.erro);
      if (r.data.exigeTotp) {
        setPedir2fa(true);
        return;
      }
      if (r.data.destino) {
        router.push(r.data.destino);
        router.refresh();
      }
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Entrar</CardTitle>
        <CardDescription>
          {pedir2fa ? "Digite o código de 6 dígitos do seu aplicativo autenticador (ou código de recuperação)." : "Acesse com seu e-mail e senha."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} className="grid gap-4" noValidate>
          {senhaAlterada && !erro && (
            <Alert>
              <AlertDescription>Senha alterada. Entre novamente.</AlertDescription>
            </Alert>
          )}
          {erro && (
            <Alert variant="destructive">
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-2">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" autoComplete="email" autoFocus={!pedir2fa} {...form.register("email")} />
            {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
          </div>
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="senha">Senha</Label>
              <Link href="/recuperar-senha" className="text-xs text-primary hover:underline">
                Esqueci minha senha
              </Link>
            </div>
            <Input id="senha" type="password" autoComplete="current-password" {...form.register("senha")} />
            {form.formState.errors.senha && <p className="text-xs text-destructive">{form.formState.errors.senha.message}</p>}
          </div>
          {pedir2fa && (
            <div className="grid gap-2 rounded-md border border-primary/40 bg-primary/5 p-3">
              <Label htmlFor="codigoTotp" className="flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-primary" /> Código de verificação (2FA)
              </Label>
              <Input
                id="codigoTotp"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                placeholder="000000 ou XXXX-XXXX"
                {...form.register("codigoTotp")}
              />
            </div>
          )}
          <Button type="submit" disabled={pendente}>
            {pendente && <Loader2 className="animate-spin" />} {pedir2fa ? "Confirmar e entrar" : "Entrar"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Quer usar o NT CRM na sua imobiliária?{" "}
            <Link href="/cadastro" className="text-primary hover:underline">
              Criar conta grátis
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
