"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { Cookie } from "lucide-react";

const STORAGE_KEY = "ntcrm_cookies_consent_v1";

/**
 * Carrega Meta Pixel e Google Analytics 4 somente após consentimento explícito de cookies (LGPD / SEG-28).
 */
export function ScriptsAnalyticsConsentidos({
  pixelId,
  gtagId,
}: {
  pixelId: string | null;
  gtagId: string | null;
}) {
  const [estado, setEstado] = useState<"indefinido" | "aceito" | "recusado">("indefinido");

  const temAnalytics = Boolean(pixelId || (gtagId && gtagId.startsWith("G-")));

  useEffect(() => {
    if (!temAnalytics) return;
    try {
      const salvo = window.localStorage.getItem(STORAGE_KEY);
      if (salvo === "aceito" || salvo === "recusado") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEstado(salvo);
      }
    } catch {
      // ignore storage errors
    }
  }, [temAnalytics]);

  if (!temAnalytics) return null;

  function responder(escolha: "aceito" | "recusado") {
    try {
      window.localStorage.setItem(STORAGE_KEY, escolha);
    } catch {
      // ignore
    }
    setEstado(escolha);
  }

  return (
    <>
      {estado === "aceito" && pixelId && (
        <Script id="meta-pixel-portal" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`}
        </Script>
      )}
      {estado === "aceito" && gtagId && gtagId.startsWith("G-") && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gtagId}`} strategy="afterInteractive" />
          <Script id="ga4-portal" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gtagId}');`}
          </Script>
        </>
      )}
      {estado === "indefinido" && (
        <div
          role="dialog"
          aria-label="Preferências de cookies"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/95 p-4 text-xs shadow-xl backdrop-blur"
        >
          <div className="flex items-start gap-2.5 sm:max-w-md">
            <Cookie className="mt-0.5 size-4 shrink-0 text-primary" />
            <p className="text-muted-foreground">
              Usamos cookies de medição e marketing para melhorar este portal. Saiba mais em nossa{" "}
              <Link href="/privacidade" className="font-medium text-primary underline">
                Política de Privacidade
              </Link>
              .
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => responder("recusado")}
              className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              Recusar
            </button>
            <button
              type="button"
              onClick={() => responder("aceito")}
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              Aceitar cookies
            </button>
          </div>
        </div>
      )}
    </>
  );
}
