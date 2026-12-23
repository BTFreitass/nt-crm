"use client";

import { useState, useTransition } from "react";
import { Bot, CheckCircle2, Loader2, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { capturarLeadPortalAction } from "@/app/actions/portal";

const OBJETIVOS = [
  "Comprar imóvel / Financiamento Caixa",
  "Consórcio Embracon (Imóveis)",
  "Consórcio Volkswagen (Veículos)",
  "Alugar ou Anunciar imóvel",
] as const;

const FAIXAS_RENDA = [
  "Até R$ 3.500",
  "R$ 3.500 a R$ 6.000",
  "R$ 6.000 a R$ 12.000",
  "Acima de R$ 12.000",
] as const;

export function AssistenteSiteWidget({
  slug,
  empresaNome,
  cor,
  whatsHref,
}: {
  slug: string;
  empresaNome: string;
  cor: string;
  whatsHref: string | null;
}) {
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState<1 | 2 | 3 | 4>(1);
  const [objetivo, setObjetivo] = useState("");
  const [renda, setRenda] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [corretorNome, setCorretorNome] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (nome.trim().length < 2 || telefone.replace(/\D/g, "").length < 10) {
      setErro("Informe seu nome e WhatsApp com DDD.");
      return;
    }
    startTransition(async () => {
      const r = await capturarLeadPortalAction(slug, {
        nome: nome.trim(),
        telefone: telefone.trim(),
        interesse: objetivo,
        renda,
        mensagem: `Qualificado via Assistente Virtual do site (Objetivo: ${objetivo} · Renda: ${renda}).`,
      });
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      setCorretorNome(r.data.corretorNome);
      setPasso(4);
    });
  }

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {aberto ? (
        <div className="w-80 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-2xl border border-[#2B2823] bg-[#151515] text-[#F2EFE8] shadow-2xl">
          <div className="flex items-center justify-between px-4 py-3 text-[#121212]" style={{ backgroundColor: cor }}>
            <div className="flex items-center gap-2 text-xs font-bold">
              <Bot className="size-4" /> Assistente {empresaNome}
            </div>
            <button type="button" onClick={() => setAberto(false)} className="rounded-full p-1 hover:bg-black/15">
              <X className="size-4" />
            </button>
          </div>

          <div className="space-y-3 p-4 text-xs">
            {passo === 1 && (
              <>
                <p className="rounded-xl bg-[#1F1F1F] p-3 text-[#D6D0C4]">
                  Olá! 👋 Em 30 segundos te conecto ao especialista certo. <strong>O que você busca hoje?</strong>
                </p>
                <div className="grid gap-1.5">
                  {OBJETIVOS.map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => {
                        setObjetivo(o);
                        setPasso(2);
                      }}
                      className="rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3 py-2 text-left text-xs font-medium hover:border-[#CFA456]"
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </>
            )}

            {passo === 2 && (
              <>
                <p className="rounded-xl bg-[#1F1F1F] p-3 text-[#D6D0C4]">
                  Perfeito! Qual a <strong>faixa de renda familiar</strong> aproximada para montarmos a melhor simulação?
                </p>
                <div className="grid gap-1.5">
                  {FAIXAS_RENDA.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setRenda(f);
                        setPasso(3);
                      }}
                      className="rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3 py-2 text-left text-xs font-medium hover:border-[#CFA456]"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </>
            )}

            {passo === 3 && (
              <form onSubmit={enviar} className="space-y-2.5">
                <p className="rounded-xl bg-[#1F1F1F] p-3 text-[#D6D0C4]">
                  Último passo! Deixe seu <strong>nome e WhatsApp</strong> para receber o estudo agora:
                </p>
                {erro && <p className="text-[11px] text-red-400">{erro}</p>}
                <input
                  type="text"
                  placeholder="Seu nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#2E2C28] bg-[#0E0E0E] px-3 text-xs text-[#F2EFE8]"
                />
                <input
                  type="tel"
                  placeholder="WhatsApp (61) 99999-9999"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#2E2C28] bg-[#0E0E0E] px-3 text-xs text-[#F2EFE8]"
                />
                <button
                  type="submit"
                  disabled={pendente}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full text-xs font-bold text-[#121212]"
                  style={{ backgroundColor: cor }}
                >
                  {pendente ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                  Receber atendimento
                </button>
              </form>
            )}

            {passo === 4 && (
              <div className="space-y-3 py-2 text-center">
                <CheckCircle2 className="mx-auto size-8 text-emerald-400" />
                <p className="font-semibold text-[#F2EFE8]">
                  Tudo certo, {nome.split(" ")[0]}!
                </p>
                <p className="text-[11px] text-[#B7B1A6]">
                  {corretorNome
                    ? `${corretorNome} já recebeu sua simulação e falará com você no WhatsApp.`
                    : `Nossa equipe da ${empresaNome} já recebeu seu pedido.`}
                </p>
                {whatsHref && (
                  <a
                    href={whatsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <MessageCircle className="size-3.5" /> Iniciar conversa agora
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="inline-flex items-center gap-2 rounded-full border border-[#3A352C] bg-[#161616] px-4 py-3 text-xs font-bold text-[#F2EFE8] shadow-xl transition-transform hover:scale-105"
        >
          <Sparkles className="size-4" style={{ color: cor }} />
          <span className="hidden sm:inline">Assistente Virtual</span>
        </button>
      )}
    </div>
  );
}
