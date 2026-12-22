import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, MessageCircle, Scale, Sparkles } from "lucide-react";
import { linkWhatsApp } from "@/lib/format";
import { obterComparadorPublico } from "@/modules/comparador/comparador.service";

export const metadata: Metadata = {
  title: "Comparativo Personalizado",
};

export default async function ComparadorPublicoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const dados = await obterComparadorPublico(token);
  if (!dados) notFound();

  const cor = dados.empresa?.corPrimaria || "#CFA456";
  const waHref = linkWhatsApp(
    dados.corretor?.telefone ?? null,
    `Olá ${dados.corretor?.nome?.split(" ")[0] ?? ""}! Analisei o comparativo "${dados.titulo}" e quero tirar uma dúvida.`,
  );

  return (
    <div className="min-h-screen bg-[#0E0E0E] px-4 py-10 text-[#F2EFE8]">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242424] pb-6">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: cor }}>
              <Scale className="size-3.5" /> {dados.empresa?.nome ?? "Estudo Comparativo"}
            </span>
            <h1 className="font-serif text-3xl font-semibold text-[#F2EFE8]">{dados.titulo}</h1>
            <p className="text-xs text-[#A9A39A]">
              Preparado especialmente para <strong className="text-[#F2EFE8]">{dados.clienteNome}</strong>
              {dados.corretor?.nome ? ` por ${dados.corretor.nome}` : ""}
              {dados.corretor?.creci ? ` (${dados.corretor.creci})` : ""}.
            </p>
          </div>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="size-4" /> Falar com o consultor
            </a>
          )}
        </header>

        <div className="grid gap-5 md:grid-cols-2">
          {dados.itens.map((item, idx) => (
            <div
              key={idx}
              className={`relative flex flex-col justify-between rounded-2xl border p-6 ${
                item.recomendado
                  ? "border-[#CFA456]/60 bg-[#171510] shadow-xl"
                  : "border-[#262626] bg-[#151515]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[#A9A39A]">
                    {item.subtitulo || `Opção ${idx + 1}`}
                  </span>
                  {item.recomendado && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#121212]"
                      style={{ backgroundColor: cor }}
                    >
                      <Sparkles className="size-3" /> Recomendado
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-serif text-2xl font-bold text-[#F2EFE8]">{item.titulo}</h2>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#262626] bg-[#0E0E0E] p-4 text-xs">
                  <div>
                    <span className="text-[#8E887E]">Valor / Crédito</span>
                    <p className="mt-0.5 text-base font-bold text-[#F2EFE8]">{item.valorTotal}</p>
                  </div>
                  <div>
                    <span className="text-[#8E887E]">Parcela estimada</span>
                    <p className="mt-0.5 text-base font-bold" style={{ color: cor }}>
                      {item.parcelaMensal}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8E887E]">Entrada / Lance</span>
                    <p className="mt-0.5 font-semibold text-[#F2EFE8]">{item.entrada}</p>
                  </div>
                  <div>
                    <span className="text-[#8E887E]">Prazo</span>
                    <p className="mt-0.5 font-semibold text-[#F2EFE8]">{item.prazo}</p>
                  </div>
                </div>

                {item.destaques.length > 0 && (
                  <ul className="mt-4 space-y-2 text-xs text-[#C9C3B8]">
                    {item.destaques.map((d, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <CheckCircle2 className="size-3.5 shrink-0" style={{ color: cor }} />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {waHref && (
                <a
                  href={linkWhatsApp(
                    dados.corretor?.telefone ?? null,
                    `Olá! Gostei da opção "${item.titulo}" no comparativo "${dados.titulo}". Quero avançar com ela!`,
                  ) ?? waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-bold text-[#121212] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: item.recomendado ? cor : "#F2EFE8" }}
                >
                  Escolher esta opção no WhatsApp
                </a>
              )}
            </div>
          ))}
        </div>

        <footer className="border-t border-[#222222] pt-5 text-center text-[11px] text-[#7E7970]">
          Simulação informativa sujeita à análise de crédito e disponibilidade. · Tecnologia NT CRM / NT Labs
        </footer>
      </div>
    </div>
  );
}
