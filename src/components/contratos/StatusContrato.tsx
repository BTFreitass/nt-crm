"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { statusContratoAction } from "@/app/actions/contratos";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import { Button } from "@/components/ui/button";

export function StatusContrato({ perfil, id, status }: { perfil: Perfil; id: string; status: "RASCUNHO" | "ENVIADO" | "ASSINADO" | "CANCELADO" }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(false);
  const mudar = (s: "ENVIADO" | "ASSINADO" | "CANCELADO", msg: string) =>
    startTransition(async () => {
      const r = await statusContratoAction(perfil, id, s);
      if (!r.ok) return void toast.error(r.erro);
      setConfirmandoCancelamento(false);
      toast.success(msg);
      router.refresh();
    });
  if (status === "ASSINADO" || status === "CANCELADO") return null;
  return (
    <>
      {status === "RASCUNHO" && (
        <Button size="sm" variant="outline" disabled={pendente} onClick={() => mudar("ENVIADO", "Marcado como enviado ao cliente.")}>
          Marcar enviado
        </Button>
      )}
      {perfil === "GESTOR" && (
        <Button size="sm" disabled={pendente} onClick={() => mudar("ASSINADO", "Contrato assinado. A reserva foi atualizada.")}>
          Marcar assinado
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={pendente} onClick={() => setConfirmandoCancelamento(true)}>
        Cancelar
      </Button>
      <DialogoConfirmacao
        aberto={confirmandoCancelamento}
        onFechar={() => setConfirmandoCancelamento(false)}
        titulo="Cancelar este contrato?"
        descricao="O contrato será marcado como cancelado e não poderá mais ser assinado."
        rotuloConfirmar="Cancelar contrato"
        destrutivo
        carregando={pendente}
        onConfirmar={() => mudar("CANCELADO", "Contrato cancelado.")}
      />
    </>
  );
}
