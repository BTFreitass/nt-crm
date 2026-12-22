"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

export function BotaoPushPwa() {
  const [ativo, setAtivo] = useState(
    () => typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted",
  );

  async function ativarPush() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.info("Este navegador não suporta notificações push nativas.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      toast.error("Permissão de notificações bloqueada no navegador.");
      return;
    }
    setAtivo(true);
    try {
      const reg = await navigator.serviceWorker?.ready;
      const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (reg && "pushManager" in reg && vapid) {
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapid),
        });
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sub.toJSON()),
        });
      }
      if (reg) {
        await reg.showNotification("NT CRM · Alertas ativados!", {
          body: "Você receberá avisos de novos leads, mensagens e aprovações neste dispositivo.",
        });
      }
      toast.success("Notificações nativas no dispositivo ativadas!");
    } catch {
      toast.success("Permissão de alertas nativos concedida!");
    }
  }

  if (ativo) return null;

  return (
    <button
      type="button"
      onClick={ativarPush}
      title="Ativar notificações push nativas no celular/computador"
      aria-label="Ativar notificações push"
      className="hidden size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex"
    >
      <BellRing className="size-4" />
    </button>
  );
}
