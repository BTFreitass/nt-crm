import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Award, Building2, Car, MessageCircle, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatarMoeda, linkWhatsApp } from "@/lib/format";
import { normalizarPortalConfig } from "@/modules/portal/portal-config";

export const metadata: Metadata = { title: "Cartas Contempladas Disponíveis" };

export default async function VitrineCartasContempladasPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const empresa = await prisma.empresa.findFirst({
    where: { slug: { equals: slug.trim().toLowerCase(), mode: "insensitive" }, ativa: true },
    select: { id: true, nome: true, corPrimaria: true, portalConfig: true },
  });
  if (!empresa) notFound();

  const cartas = await prisma.cartaContempladaVitrine.findMany({
    where: { empresaId: empresa.id, status: "DISPONIVEL" },
    orderBy: [{ destaque: "desc" }, { valorCredito: "asc" }],
  });

  const cor = empresa.corPrimaria && empresa.corPrimaria !== "#e3261c" ? empresa.corPrimaria : "#CFA456";
  const cfg = normalizarPortalConfig(empresa.portalConfig);

  return (
    <div className="min-h-screen bg-[#0E0E0E] px-4 py-10 text-[#F2EFE8]">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="border-b border-[#242424] pb-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: cor }}>
            <Award className="size-3.5" /> {empresa.nome}
          </span>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">
            Cartas Contempladas Disponíveis
          </h1>
          <p className="mt-1 text-xs text-[#A9A39A]">
            Crédito pronto para faturamento imediato — imóveis e veículos com transferência segura.
          </p>
        </header>

        {cartas.length === 0 ? (
          <div className="rounded-2xl border border-[#262626] bg-[#151515] p-10 text-center text-sm text-[#A9A39A]">
            Nenhuma carta contemplada disponível nesta vitrine no momento. Consulte nossa equipe para encomendar a carta ideal.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cartas.map((c) => {
              const wa = linkWhatsApp(
                cfg.whatsapp || null,
                `Olá! Tenho interesse na Carta Contemplada ${c.administradora} de ${formatarMoeda(Number(c.valorCredito))} (entrada ${formatarMoeda(Number(c.valorEntrada))}).`,
              );
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#2B2823] bg-[#151515] p-6 shadow-lg"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#121212]"
                        style={{ backgroundColor: cor }}
                      >
                        {c.tipoBem === "VEICULO" ? <Car className="size-3" /> : <Building2 className="size-3" />}
                        {c.tipoBem === "VEICULO" ? "Veículo" : "Imóvel"}
                      </span>
                      {c.destaque && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-amber-400">
                          <Sparkles className="size-3" /> Destaque
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-[#A9A39A]">{c.administradora}</p>
                    <p className="mt-0.5 font-serif text-3xl font-bold text-[#F2EFE8]">
                      {formatarMoeda(Number(c.valorCredito))}
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#262626] bg-[#0E0E0E] p-3 text-xs">
                      <div>
                        <span className="text-[#8E887E]">Entrada (Ágio)</span>
                        <p className="font-bold" style={{ color: cor }}>{formatarMoeda(Number(c.valorEntrada))}</p>
                      </div>
                      <div>
                        <span className="text-[#8E887E]">Saldo</span>
                        <p className="font-bold text-[#F2EFE8]">
                          {c.parcelasRestantes}x {formatarMoeda(Number(c.valorParcela))}
                        </p>
                      </div>
                    </div>
                    {c.observacoes && <p className="mt-3 text-xs text-[#B7B1A6]">{c.observacoes}</p>}
                  </div>
                  {wa ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="size-4" /> Reservar esta carta no WhatsApp
                    </a>
                  ) : (
                    <a
                      href={`/vitrine/${slug}#contato`}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold text-[#121212] transition-opacity hover:opacity-90"
                      style={{ backgroundColor: cor }}
                    >
                      Tenho interesse nesta carta →
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
