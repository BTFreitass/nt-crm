"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstaladorPwa() {
  const [eventoInstalacao, setEventoInstalacao] = useState<BeforeInstallPromptEvent | null>(null);
  const [jaInstalado, setJaInstalado] = useState(false);
  const [ehIos, setEhIos] = useState(false);
  const [modalIos, setModalIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

    const frame = window.requestAnimationFrame(() => {
      if (standalone) setJaInstalado(true);
      if (ios) setEhIos(true);
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // silencia em ambientes sem HTTPS/SW
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setEventoInstalacao(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setEventoInstalacao(null);
      setJaInstalado(true);
      toast.success("NT CRM instalado na tela inicial!");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (jaInstalado) return null;
  if (!eventoInstalacao && !ehIos) return null;

  async function instalar() {
    if (eventoInstalacao) {
      await eventoInstalacao.prompt();
      const escolha = await eventoInstalacao.userChoice;
      if (escolha.outcome === "accepted") {
        setEventoInstalacao(null);
      }
      return;
    }
    if (ehIos) {
      setModalIos(true);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => void instalar()}
        title="Instalar NT CRM como aplicativo no celular ou computador"
        className="h-8 gap-1.5 px-2 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary"
      >
        <Download className="size-3.5" />
        <span className="hidden lg:inline">Instalar App</span>
      </Button>

      <Dialog open={modalIos} onOpenChange={setModalIos}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="size-4 text-primary" /> Instalar NT CRM no iPhone
            </DialogTitle>
            <DialogDescription>
              Adicione o NT CRM à tela inicial para abrir em tela cheia como aplicativo:
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-2.5 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                1
              </span>
              <span>
                Toque no botão <strong className="inline-flex items-center gap-1 text-foreground"><Share className="size-3.5" /> Compartilhar</strong> na barra inferior do Safari.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                2
              </span>
              <span>
                Role para baixo e toque em <strong className="text-foreground">Adicionar à Tela de Início</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                3
              </span>
              <span>
                Toque em <strong className="text-foreground">Adicionar</strong> no canto superior direito.
              </span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
