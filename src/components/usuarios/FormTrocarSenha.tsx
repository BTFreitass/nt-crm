"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { trocarSenhaAction } from "@/app/actions/usuarios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormTrocarSenha({ perfil }: { perfil: Perfil }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pendente, startTransition] = useTransition();
  return (
    <form
      ref={ref}
      className="grid max-w-sm gap-3"
      action={(fd) =>
        startTransition(async () => {
          const r = await trocarSenhaAction(perfil, { atual: fd.get("atual"), nova: fd.get("nova"), confirmacao: fd.get("confirmacao") });
          if (!r.ok) return void toast.error(r.erro);
          toast.success("Senha alterada. Entre novamente.");
          ref.current?.reset();
          router.replace(r.data.destino);
          router.refresh();
        })
      }
    >
      <div className="grid gap-1.5">
        <Label htmlFor="s-atual">Senha atual</Label>
        <Input id="s-atual" name="atual" type="password" autoComplete="current-password" required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="s-nova">Nova senha</Label>
        <Input id="s-nova" name="nova" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="s-conf">Confirme a nova senha</Label>
        <Input id="s-conf" name="confirmacao" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <Button type="submit" disabled={pendente} className="w-fit">
        Trocar senha
      </Button>
    </form>
  );
}
