import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, FileCheck2, Home, MessageCircle, ShieldCheck, XCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatarData, linkWhatsApp } from "@/lib/format";

export const metadata: Metadata = {
  title: "Acompanhamento da Análise de Crédito",
  robots: { index: false, follow: false },
};

function etapaNumerica(situacaoNome: string, finaliza: boolean, cancela: boolean): number {
  if (cancela) return 0;
  if (finaliza) return 3;
  const n = situacaoNome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/aprovad|contrat|escritur/.test(n)) return 3;
  if (/correspondente|analise|banco|caixa|qv|condicion/.test(n)) return 2;
  return 1;
}

export default async function AcompanharPastaPublicaPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const pc = await prisma.preCadastro.findUnique({
    where: { tokenAcompanhamento: token },
    include: {
      empresa: { select: { nome: true, corPrimaria: true } },
      pessoa: { select: { nome: true } },
      empreendimento: { select: { nome: true } },
      corretor: { select: { nome: true, telefone: true } },
      situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
    },
  });
  if (!pc) notFound();
  if (pc.tokenAcompanhamentoExpiraEm && pc.tokenAcompanhamentoExpiraEm < new Date()) notFound();

  const docs = await prisma.documento.findMany({
    where: {
      empresaId: pc.empresaId,
      entidade: "PreCadastro",
      entidadeId: pc.id,
      excluidoEm: null,
    },
    select: { id: true, tipo: true, status: true, motivoRecusa: true },
    orderBy: { criadoEm: "asc" },
  });

  const cor = pc.empresa.corPrimaria || "#CFA456";
  const etapaAtual = etapaNumerica(pc.situacao.nome, pc.situacao.finaliza, pc.situacao.cancela);
  const etapas = [
    { num: 1, titulo: "Documentação", desc: "Envio e conferência dos documentos" },
    { num: 2, titulo: "Análise Bancária", desc: "Correspondente e avaliação de crédito" },
    { num: 3, titulo: "Crédito Aprovado", desc: "Aprovação liberada para escolha da unidade" },
    { num: 4, titulo: "Contrato & Chaves", desc: "Assinatura e entrega das chaves" },
  ];

  const waHref = linkWhatsApp(
    pc.corretor.telefone,
    `Olá ${pc.corretor.nome.split(" ")[0]}! Estou acompanhando minha pasta do ${pc.empreendimento.nome} pelo portal e gostaria de tirar uma dúvida.`,
  );

  return (
    <div className="min-h-screen bg-[#0E0E0E] px-4 py-10 text-[#F2EFE8]">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="rounded-2xl border border-[#262626] bg-[#151515] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: cor }}>
                <Home className="size-3.5" /> {pc.empresa.nome}
              </span>
              <h1 className="mt-1 font-serif text-2xl font-semibold text-[#F2EFE8] sm:text-3xl">
                Acompanhamento da sua Pasta
              </h1>
              <p className="mt-1 text-xs text-[#A9A39A]">
                Cliente: <strong className="text-[#F2EFE8]">{pc.pessoa.nome}</strong> · Empreendimento:{" "}
                <strong className="text-[#F2EFE8]">{pc.empreendimento.nome}</strong>
              </p>
            </div>
            <span
              className="rounded-full px-3.5 py-1.5 text-xs font-bold uppercase text-[#121212]"
              style={{ backgroundColor: pc.situacao.cancela ? "#ef4444" : cor }}
            >
              {pc.situacao.nome}
            </span>
          </div>
          <p className="mt-3 text-[11px] text-[#8E887E]">
            Última atualização: {formatarData(pc.atualizadoEm)} · Consultor responsável: {pc.corretor.nome}
          </p>
        </header>

        {/* Linha do tempo estilo rastreio */}
        <section className="rounded-2xl border border-[#262626] bg-[#151515] p-6">
          <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider text-[#C9C3B8]">
            Linha do tempo do seu processo
          </h2>
          <div className="grid gap-4 sm:grid-cols-4">
            {etapas.map((e) => {
              const concluida = etapaAtual >= e.num;
              const ativa = etapaAtual === e.num;
              return (
                <div
                  key={e.num}
                  className={`rounded-xl border p-3.5 ${
                    ativa
                      ? "border-[#CFA456] bg-[#CFA456]/10"
                      : concluida
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-[#262626] bg-[#101010] opacity-60"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {concluida ? (
                      <CheckCircle2 className="size-4 text-emerald-400" />
                    ) : (
                      <Clock className="size-4 text-[#8E887E]" />
                    )}
                    <span className="text-xs font-bold text-[#F2EFE8]">{e.num}. {e.titulo}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#A9A39A]">{e.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Situação dos documentos */}
        <section className="rounded-2xl border border-[#262626] bg-[#151515] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#C9C3B8]">
              <FileCheck2 className="size-4" style={{ color: cor }} /> Status dos Documentos ({docs.length})
            </h2>
          </div>

          {pc.observacoesDocumentacao && (
            <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              <strong>Observação da equipe:</strong> {pc.observacoesDocumentacao}
            </div>
          )}

          {docs.length === 0 ? (
            <p className="text-xs text-[#A9A39A]">
              Ainda estamos aguardando o envio inicial dos seus documentos. Fale com seu consultor abaixo.
            </p>
          ) : (
            <ul className="divide-y divide-[#222222]">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-[#F2EFE8]">{d.tipo}</p>
                    {d.status === "RECUSADO" && d.motivoRecusa && (
                      <p className="text-[11px] text-red-400">Motivo: {d.motivoRecusa}</p>
                    )}
                  </div>
                  {d.status === "OK" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                      <CheckCircle2 className="size-3" /> Aprovado
                    </span>
                  ) : d.status === "RECUSADO" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-400">
                      <XCircle className="size-3" /> Reenviar
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                      <Clock className="size-3" /> Em análise
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {waHref && (
          <div className="flex justify-center">
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-xs font-bold text-white shadow-lg hover:bg-emerald-500"
            >
              <MessageCircle className="size-4" /> Falar com {pc.corretor.nome} no WhatsApp
            </a>
          </div>
        )}

        <footer className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-[#7E7970]">
          <ShieldCheck className="size-3.5" /> Portal seguro de acompanhamento · NT CRM / NT Labs
        </footer>
      </div>
    </div>
  );
}
