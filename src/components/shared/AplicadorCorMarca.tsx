"use client";

import { useEffect } from "react";
import { calcularForegroundContraste } from "@/lib/cor-marca";

/**
 * Aplica `--primary` e `--primary-foreground` diretamente em `document.documentElement`
 * para que modais, popovers e dialogs (portais Radix em `<body>`) herdem a cor white-label com contraste acessível (VIS-07).
 */
export function AplicadorCorMarca({ corPrimaria }: { corPrimaria?: string | null }) {
  useEffect(() => {
    const root = document.documentElement;
    if (!corPrimaria || !/^#[0-9a-fA-F]{6}$/.test(corPrimaria)) {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
      return;
    }
    root.style.setProperty("--primary", corPrimaria);
    root.style.setProperty("--primary-foreground", calcularForegroundContraste(corPrimaria));
    return () => {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
    };
  }, [corPrimaria]);

  return null;
}
