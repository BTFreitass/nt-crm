"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type DialogoConfirmacaoProps = {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  descricao?: string;
  rotuloConfirmar?: string;
  rotuloCancelar?: string;
  destrutivo?: boolean;
  carregando?: boolean;
  /** Quando preenchido, renderiza um campo de texto (substitui `window.prompt()`). */
  campoTexto?: {
    rotulo: string;
    placeholder?: string;
    valorInicial?: string;
    obrigatorio?: boolean;
  };
  onConfirmar: (textoInformado?: string) => void | Promise<void>;
};

export function DialogoConfirmacao({
  aberto,
  onFechar,
  titulo,
  descricao,
  rotuloConfirmar = "Confirmar",
  rotuloCancelar = "Cancelar",
  destrutivo = false,
  carregando = false,
  campoTexto,
  onConfirmar,
}: DialogoConfirmacaoProps) {
  const [texto, setTexto] = useState(campoTexto?.valorInicial ?? "");
  const [erro, setErro] = useState("");

  function lidarOpenChange(open: boolean) {
    if (!open && !carregando) {
      setErro("");
      setTexto(campoTexto?.valorInicial ?? "");
      onFechar();
    }
  }

  async function confirmar() {
    if (campoTexto?.obrigatorio && !texto.trim()) {
      setErro("Preencha este campo para continuar.");
      return;
    }
    setErro("");
    await onConfirmar(campoTexto ? texto.trim() : undefined);
    setTexto(campoTexto?.valorInicial ?? "");
  }

  return (
    <Dialog open={aberto} onOpenChange={lidarOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {destrutivo && <AlertTriangle className="size-4 shrink-0 text-destructive" />}
            <span>{titulo}</span>
          </DialogTitle>
          {descricao && <DialogDescription>{descricao}</DialogDescription>}
        </DialogHeader>

        {campoTexto && (
          <div className="grid gap-1.5 py-1">
            <Label htmlFor="dialogo-confirmacao-texto">{campoTexto.rotulo}</Label>
            <Input
              id="dialogo-confirmacao-texto"
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                if (erro) setErro("");
              }}
              placeholder={campoTexto.placeholder}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && !carregando) {
                  e.preventDefault();
                  void confirmar();
                }
              }}
            />
            {erro && <p className="text-xs text-destructive">{erro}</p>}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={() => lidarOpenChange(false)} disabled={carregando}>
            {rotuloCancelar}
          </Button>
          <Button
            type="button"
            variant={destrutivo ? "destructive" : "default"}
            onClick={() => void confirmar()}
            disabled={carregando}
          >
            {carregando ? "Processando..." : rotuloConfirmar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
