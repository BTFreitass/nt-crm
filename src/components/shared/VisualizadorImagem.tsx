"use client";

import { useRef, useState } from "react";
import { Maximize2, Move, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const ZOOM_MIN = 50;
const ZOOM_MAX = 400;
const ZOOM_PASSO = 25;

/**
 * Visualizador interativo de imagens de documentos:
 * - Arrastar com mouse ou toque (pan) em qualquer direção sem cortar bordas
 * - Zoom de 50% a 400% pelos botões, roda do mouse ou duplo clique
 * - Rotação de 90° e reset rápido para centralizar
 */
export function VisualizadorImagem({ src, alt, compacto = false }: { src: string; alt: string; compacto?: boolean }) {
  const [zoom, setZoom] = useState(100);
  const [rotacao, setRotacao] = useState(0);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [arrastando, setArrastando] = useState(false);
  const inicioRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  function ajustarZoom(novo: number) {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, novo));
    setZoom(clamped);
    if (clamped <= 100) setPos({ x: 0, y: 0 });
  }

  function resetar() {
    setZoom(100);
    setRotacao(0);
    setPos({ x: 0, y: 0 });
  }

  function aoRoda(e: React.WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? ZOOM_PASSO : -ZOOM_PASSO;
    ajustarZoom(zoom + delta);
  }

  function aoPressionar(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastando(true);
    inicioRef.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  }

  function aoMover(e: React.PointerEvent<HTMLDivElement>) {
    if (!inicioRef.current) return;
    setPos({
      x: inicioRef.current.px + (e.clientX - inicioRef.current.x),
      y: inicioRef.current.py + (e.clientY - inicioRef.current.y),
    });
  }

  function aoSoltar(e: React.PointerEvent<HTMLDivElement>) {
    if (inicioRef.current) {
      inicioRef.current = null;
      setArrastando(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignora se já soltou
      }
    }
  }

  function aoDuploClique() {
    if (zoom > 100) {
      setZoom(100);
      setPos({ x: 0, y: 0 });
    } else {
      setZoom(200);
    }
  }

  return (
    <div className={`flex h-full w-full flex-col gap-2 ${compacto ? "min-h-[48vh]" : "min-h-[56vh]"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Move className="size-3.5 shrink-0" />
          {compacto ? "Arraste · Scroll/duplo clique: zoom" : "Arraste a imagem para mover · Roda do mouse ou duplo clique para zoom"}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-7"
            title="Diminuir zoom"
            aria-label="Diminuir zoom"
            onClick={() => ajustarZoom(zoom - ZOOM_PASSO)}
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <button
            type="button"
            onClick={resetar}
            title="Clique para voltar ao tamanho padrão (100%)"
            className="w-12 rounded px-1 py-0.5 text-center text-xs font-medium tabular-nums hover:bg-muted"
          >
            {zoom}%
          </button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-7"
            title="Aumentar zoom"
            aria-label="Aumentar zoom"
            onClick={() => ajustarZoom(zoom + ZOOM_PASSO)}
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-7"
            title="Girar 90°"
            aria-label="Girar 90 graus"
            onClick={() => setRotacao((r) => (r + 90) % 360)}
          >
            <RotateCw className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2 text-xs"
            title="Ajustar e centralizar imagem"
            onClick={resetar}
          >
            <Maximize2 className="size-3" /> Ajustar
          </Button>
        </div>
      </div>

      <div
        onWheel={aoRoda}
        onPointerDown={aoPressionar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onDoubleClick={aoDuploClique}
        className={`relative flex flex-1 items-center justify-center overflow-hidden rounded-lg border bg-muted/40 select-none touch-none ${
          compacto ? "min-h-[46vh]" : "min-h-[54vh]"
        } ${arrastando ? "cursor-grabbing" : "cursor-grab"}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{
            transform: `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${zoom / 100}) rotate(${rotacao}deg)`,
            transformOrigin: "center center",
          }}
          className={`${compacto ? "max-h-[46vh]" : "max-h-[52vh]"} max-w-full rounded object-contain ${arrastando ? "" : "transition-transform duration-150"}`}
        />
      </div>
    </div>
  );
}
