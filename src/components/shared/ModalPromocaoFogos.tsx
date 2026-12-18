"use client";

import { useEffect, useRef, useState } from "react";
import { PartyPopper, Sparkles, X } from "lucide-react";
import type { AlertaPromocaoMetaPastas } from "@/modules/metas/metas.service";
import { Button } from "@/components/ui/button";

type Particula = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  cor: string;
  alpha: number;
  raio: number;
  decaimento: number;
};

const CORES_FOGOS = [
  "#facc15",
  "#ef4444",
  "#22c55e",
  "#38bdf8",
  "#f472b6",
  "#a855f7",
  "#fb923c",
  "#ffffff",
];

function CanvasFogos({ ativo }: { ativo: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!ativo) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const particulas: Particula[] = [];

    function ajustarTamanho() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    ajustarTamanho();
    window.addEventListener("resize", ajustarTamanho);

    function estourar(cx: number, cy: number) {
      const corBase = CORES_FOGOS[Math.floor(Math.random() * CORES_FOGOS.length)] ?? "#facc15";
      const total = 48 + Math.floor(Math.random() * 24);
      for (let i = 0; i < total; i++) {
        const angulo = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.2;
        const vel = 2.2 + Math.random() * 5.2;
        particulas.push({
          x: cx,
          y: cy,
          vx: Math.cos(angulo) * vel,
          vy: Math.sin(angulo) * vel,
          cor: Math.random() > 0.3 ? corBase : CORES_FOGOS[Math.floor(Math.random() * CORES_FOGOS.length)] ?? "#fff",
          alpha: 1,
          raio: 2 + Math.random() * 2.4,
          decaimento: 0.011 + Math.random() * 0.012,
        });
      }
    }

    // Dispara 3 fogos logo na abertura
    estourar(window.innerWidth * 0.25, window.innerHeight * 0.28);
    estourar(window.innerWidth * 0.75, window.innerHeight * 0.25);
    estourar(window.innerWidth * 0.5, window.innerHeight * 0.2);

    const intervalo = window.setInterval(() => {
      const x = window.innerWidth * (0.15 + Math.random() * 0.7);
      const y = window.innerHeight * (0.15 + Math.random() * 0.45);
      estourar(x, y);
    }, 650);

    function desenhar() {
      if (!ctx || !canvas) return;
      ctx.fillStyle = "rgba(8, 12, 24, 0.22)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = particulas.length - 1; i >= 0; i--) {
        const p = particulas[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06; // gravidade suave
        p.vx *= 0.985;
        p.alpha -= p.decaimento;

        if (p.alpha <= 0) {
          particulas.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.raio, 0, Math.PI * 2);
        ctx.fillStyle = p.cor;
        ctx.shadowColor = p.cor;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.restore();
      }

      animId = window.requestAnimationFrame(desenhar);
    }

    animId = window.requestAnimationFrame(desenhar);

    return () => {
      window.clearInterval(intervalo);
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", ajustarTamanho);
    };
  }, [ativo]);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0" />;
}

export function ModalPromocaoFogos({
  usuarioId,
  alerta,
  previaAberta,
  onFecharPrevia,
}: {
  usuarioId?: string;
  alerta: AlertaPromocaoMetaPastas | null;
  previaAberta?: boolean;
  onFecharPrevia?: () => void;
}) {
  const [abertoAuto, setAbertoAuto] = useState(false);

  useEffect(() => {
    if (!alerta || !usuarioId || previaAberta !== undefined) return;
    const chave = `nt_crm_promocao_vista_${usuarioId}_${alerta.competencia}`;
    const frame = window.requestAnimationFrame(() => {
      try {
        if (!window.localStorage.getItem(chave)) {
          setAbertoAuto(true);
        }
      } catch {
        setAbertoAuto(true);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [alerta, usuarioId, previaAberta]);

  const aberto = previaAberta !== undefined ? previaAberta : abertoAuto;
  if (!aberto || !alerta) return null;

  function fechar() {
    if (onFecharPrevia) {
      onFecharPrevia();
      return;
    }
    if (usuarioId && alerta) {
      try {
        window.localStorage.setItem(`nt_crm_promocao_vista_${usuarioId}_${alerta.competencia}`, "1");
      } catch {
        // ignora erro de storage
      }
    }
    setAbertoAuto(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-promocao"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
    >
      <CanvasFogos ativo={aberto} />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-6 text-center text-white shadow-2xl shadow-amber-500/20">
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar"
          className="absolute right-3 top-3 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>

        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-pink-500 text-slate-950 shadow-lg shadow-amber-500/40">
          <PartyPopper className="size-8" />
        </div>

        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-0.5 text-xs font-semibold text-amber-300">
          <Sparkles className="size-3.5" /> Virada de mês · {alerta.rotuloMes}
        </div>

        <h2
          id="titulo-modal-promocao"
          className="mt-4 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl"
        >
          Parabéns! Você foi promovido/promovida!
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-slate-200">
          Em <strong>{alerta.rotuloMes}</strong> você subiu{" "}
          <strong className="text-amber-300">{alerta.pastasRealizadas}</strong> de{" "}
          <strong className="text-amber-300">{alerta.metaPastas}</strong>{" "}
          {alerta.metaPastas === 1 ? "pasta" : "pastas"} da sua meta individual... 🎆
        </p>

        <p className="mt-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
          😂 Calma, é brincadeira! Novo mês começou — bora subir as pastas e bater a meta com folga!
        </p>

        <Button
          type="button"
          onClick={fechar}
          className="mt-5 w-full bg-gradient-to-r from-amber-500 to-yellow-400 font-bold text-slate-950 hover:from-amber-400 hover:to-yellow-300"
        >
          🎉 Fechar e bora bater a meta deste mês!
        </Button>
      </div>
    </div>
  );
}
