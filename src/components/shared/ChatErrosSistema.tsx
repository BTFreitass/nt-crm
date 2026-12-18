"use client";

import { useState } from "react";
import { Bug, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { listarMensagensAction, type MensagemChat } from "@/app/actions/mensagens";
import { Chat } from "@/components/shared/Chat";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ChatErrosSistema({
  perfil,
  empresaId,
  usuarioId,
}: {
  perfil: Perfil;
  empresaId: string;
  usuarioId: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<MensagemChat[] | null>(null);

  async function abrir() {
    setAberto(true);
    setMensagens(null);
    const r = await listarMensagensAction(perfil, "ErroSistema", empresaId);
    if (r.ok) {
      setMensagens(r.data);
    } else {
      toast.error(r.erro);
      setMensagens([]);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => void abrir()}
        title="Chat exclusivo de Erros do Sistema (texto, áudio e prints)"
        aria-label="Chat de Erros do Sistema"
        className="size-9 text-muted-foreground hover:text-destructive"
      >
        <Bug className="size-4" />
      </Button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Bug className="size-4 text-destructive" />
              Chat Exclusivo · Erros do Sistema
            </DialogTitle>
            <DialogDescription>
              Canal direto para relatar problemas técnicos. Você pode escrever, gravar áudio ou anexar/colar prints da tela (Ctrl+V).
            </DialogDescription>
          </DialogHeader>
          {mensagens === null ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" /> Carregando histórico de relatos...
            </div>
          ) : (
            <Chat
              perfil={perfil}
              entidade="ErroSistema"
              id={empresaId}
              usuarioId={usuarioId}
              iniciais={mensagens}
              permitirImagem
              placeholder="Descreva o erro, grave um áudio ou cole um print da tela (Ctrl+V)..."
              textoVazio="Nenhum erro relatado ainda. Se encontrar algum problema no sistema, envie texto, áudio ou print aqui!"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
