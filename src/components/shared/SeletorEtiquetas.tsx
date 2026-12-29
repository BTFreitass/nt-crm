"use client";

import { useState, useTransition } from "react";
import { Tag } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { atualizarEtiquetasAction } from "@/app/actions/etiquetas";
import { classeEtiqueta, ETIQUETAS_DISPONIVEIS } from "@/lib/etiquetas";

export function SeletorEtiquetas({
  perfil,
  entidade,
  id,
  iniciais,
  bloqueado = false,
}: {
  perfil: Perfil;
  entidade: "Lead" | "PreCadastro";
  id: string;
  iniciais: string[];
  bloqueado?: boolean;
}) {
  const [tags, setTags] = useState<string[]>(iniciais);
  const [pendente, startTransition] = useTransition();

  function alternar(tagId: string) {
    if (bloqueado) return;
    const proximo = tags.includes(tagId) ? tags.filter((t) => t !== tagId) : [...tags, tagId];
    setTags(proximo);
    startTransition(async () => {
      const r = await atualizarEtiquetasAction(perfil, entidade, id, proximo);
      if (!r.ok) {
        setTags(tags);
        toast.error(r.erro);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
        <Tag className="size-3" /> Etiquetas:
      </span>
      {ETIQUETAS_DISPONIVEIS.map((et) => {
        const ativa = tags.includes(et.id);
        if (bloqueado && !ativa) return null;
        return (
          <button
            key={et.id}
            type="button"
            disabled={pendente || bloqueado}
            onClick={() => alternar(et.id)}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all ${
              ativa ? classeEtiqueta(et.id) : "border-dashed border-border text-muted-foreground opacity-60 hover:opacity-100"
            } ${bloqueado ? "cursor-default" : ""}`}
          >
            {ativa ? "✓ " : "+ "}
            {et.label}
          </button>
        );
      })}
      {bloqueado && tags.length === 0 && (
        <span className="text-[11px] text-muted-foreground">nenhuma</span>
      )}
    </div>
  );
}
