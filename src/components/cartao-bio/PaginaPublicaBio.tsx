"use client";

import { useState, useTransition } from "react";
import {
  AtSign,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { CartaoBioDados } from "@/modules/cartao-bio/cartao-bio.service";
import { obterTemaBio } from "@/modules/cartao-bio/temas-bio";
import { capturarLeadCartaoBioAction } from "@/app/actions/cartao-bio";
import { linkWhatsApp } from "@/lib/format";
import { urlExternaSegura } from "@/lib/seguranca";

function baixarVCard(c: CartaoBioDados) {
  const tel = (c.whatsapp ?? "").replace(/\D/g, "");
  const linhas = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${c.nome}`,
    `ORG:${c.empresaNome}`,
    c.subtitulo ? `TITLE:${c.subtitulo}` : null,
    tel ? `TEL;TYPE=CELL,VOICE:+55${tel.startsWith("55") ? tel.slice(2) : tel}` : null,
    c.email ? `EMAIL:${c.email}` : null,
    c.creci ? `NOTE:CRECI ${c.creci}` : null,
    "END:VCARD",
  ]
    .filter(Boolean)
    .join("\r\n");

  const blob = new Blob([linhas], { type: "text/vcard;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${c.slug || "contato"}.vcf`;
  a.click();
  URL.revokeObjectURL(url);
}

export function PaginaPublicaBio({
  cartao,
  modoPrevia = false,
}: {
  cartao: CartaoBioDados;
  modoPrevia?: boolean;
}) {
  const tema = obterTemaBio(cartao.tema);
  const [nomeLead, setNomeLead] = useState("");
  const [telLead, setTelLead] = useState("");
  const [rendaLead, setRendaLead] = useState("");
  const [interesseLead, setInteresseLead] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [pendente, startTransition] = useTransition();

  const raioBotao =
    cartao.formatoBotao === "square"
      ? "rounded-md"
      : cartao.formatoBotao === "round"
        ? "rounded-xl"
        : "rounded-full";

  const estiloBotaoCss: React.CSSProperties =
    cartao.estiloBotao === "outline"
      ? {
          backgroundColor: "transparent",
          border: `1.5px solid ${tema.accent}`,
          color: tema.text,
        }
      : cartao.estiloBotao === "glass"
        ? {
            backgroundColor: "rgba(255,255,255,0.14)",
            border: "1px solid rgba(255,255,255,0.22)",
            backdropFilter: "blur(8px)",
            color: tema.text,
          }
        : {
            backgroundColor: tema.btnBg,
            color: tema.btnText,
          };

  const waHref = linkWhatsApp(
    cartao.whatsapp,
    `Olá ${cartao.nome.split(" ")[0]}! Vim pelo seu Cartão Digital / Link na Bio e gostaria de saber mais sobre os imóveis.`,
  );

  const instaLimpo = cartao.instagram?.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").trim();
  const instaHref = instaLimpo ? `https://instagram.com/${instaLimpo}` : null;

  function enviarLead(e: React.FormEvent) {
    e.preventDefault();
    if (modoPrevia) {
      toast.info("Na página pública, este formulário envia o lead direto para o seu Kanban!");
      return;
    }
    startTransition(async () => {
      const r = await capturarLeadCartaoBioAction(cartao.slug, {
        nome: nomeLead,
        telefone: telLead,
        renda: rendaLead,
        interesse: interesseLead,
      });
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setEnviado(true);
      toast.success("Dados enviados! Em breve entrarei em contato no WhatsApp.");
    });
  }

  return (
    <div
      className={modoPrevia ? "min-h-full w-full px-4 py-7" : "min-h-screen w-full px-4 py-10"}
      style={{ background: tema.bgCss, color: tema.text }}
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 text-center">
        {/* Avatar */}
        {cartao.avatarDataUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cartao.avatarDataUrl}
            alt={cartao.nome}
            className="size-24 rounded-full object-cover shadow-lg"
            style={{ border: `3px solid ${tema.accent}` }}
          />
        ) : (
          <div
            className="flex size-24 items-center justify-center rounded-full text-2xl font-extrabold shadow-lg"
            style={{ backgroundColor: tema.accent, color: tema.bg1 }}
          >
            {cartao.nome
              .split(" ")
              .slice(0, 2)
              .map((p) => p[0])
              .join("")
              .toUpperCase()}
          </div>
        )}

        {/* Nome & Bio */}
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight">{cartao.nome}</h1>
          {cartao.subtitulo && (
            <p className="text-xs font-medium" style={{ color: tema.accent }}>
              {cartao.subtitulo}
              {cartao.creci ? ` · CRECI ${cartao.creci}` : ""}
            </p>
          )}
          {cartao.bio && (
            <p className="mx-auto max-w-sm pt-1 text-xs leading-relaxed" style={{ color: tema.muted }}>
              {cartao.bio}
            </p>
          )}
        </div>

        {/* Botões principais (NFC vCard + WhatsApp + Vitrine + Links personalizados) */}
        <div className="grid w-full gap-2.5">
          {waHref && (
            <a
              href={modoPrevia ? "#whatsapp" : waHref}
              target={modoPrevia ? undefined : "_blank"}
              rel="noreferrer"
              onClick={(e) => modoPrevia && e.preventDefault()}
              className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold shadow-sm transition-transform active:scale-[0.98] ${raioBotao}`}
              style={{ backgroundColor: "#16a34a", color: "#ffffff" }}
            >
              <MessageCircle className="size-4" /> Falar no WhatsApp agora
            </a>
          )}

          <button
            type="button"
            onClick={() => (modoPrevia ? toast.info("Baixa o contato .vcf direto na agenda do cliente!") : baixarVCard(cartao))}
            className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98] ${raioBotao}`}
            style={estiloBotaoCss}
          >
            <UserPlus className="size-4" /> Salvar meu contato na agenda (NFC)
          </button>

          {cartao.mostrarVitrine && cartao.empresaSlug && (
            <a
              href={modoPrevia ? "#vitrine" : `/vitrine/${cartao.empresaSlug}`}
              onClick={(e) => modoPrevia && e.preventDefault()}
              className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98] ${raioBotao}`}
              style={estiloBotaoCss}
            >
              <Building2 className="size-4" /> Ver imóveis disponíveis
            </a>
          )}

          {cartao.links.map((lk, idx) => {
            const safeUrl = urlExternaSegura(lk.url);
            if (!safeUrl && !modoPrevia) return null;
            return (
              <a
                key={idx}
                href={modoPrevia ? "#link" : (safeUrl ?? "#")}
                target={modoPrevia ? undefined : "_blank"}
                rel="noreferrer"
                onClick={(e) => modoPrevia && e.preventDefault()}
                className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98] ${raioBotao}`}
                style={lk.destaque ? { backgroundColor: tema.accent, color: "#111111" } : estiloBotaoCss}
              >
                <ExternalLink className="size-3.5" /> {lk.titulo}
              </a>
            );
          })}
        </div>

        {/* Atalhos sociais */}
        {(instaHref || cartao.email) && (
          <div className="flex items-center justify-center gap-3">
            {instaHref && (
              <a
                href={modoPrevia ? "#insta" : instaHref}
                target={modoPrevia ? undefined : "_blank"}
                rel="noreferrer"
                onClick={(e) => modoPrevia && e.preventDefault()}
                className="flex size-10 items-center justify-center rounded-full transition-transform hover:scale-105"
                style={{ backgroundColor: tema.cardBg, color: tema.text }}
                aria-label="Instagram"
              >
                <AtSign className="size-4" />
              </a>
            )}
            {cartao.email && (
              <a
                href={modoPrevia ? "#mail" : `mailto:${cartao.email}`}
                onClick={(e) => modoPrevia && e.preventDefault()}
                className="flex size-10 items-center justify-center rounded-full transition-transform hover:scale-105"
                style={{ backgroundColor: tema.cardBg, color: tema.text }}
                aria-label="E-mail"
              >
                <Mail className="size-4" />
              </a>
            )}
          </div>
        )}

        {/* Formulário de captação direto para o Kanban do corretor */}
        {cartao.mostrarFormularioLead && (
          <div
            className="w-full rounded-2xl p-4 text-left shadow-sm"
            style={{ backgroundColor: tema.cardBg, border: "1px solid rgba(255,255,255,0.12)" }}
          >
            <p className="text-sm font-bold">Quero simular meu imóvel</p>
            <p className="mt-0.5 text-[11px]" style={{ color: tema.muted }}>
              Deixe seu contato e faço uma simulação gratuita Caixa / MCMV para você.
            </p>

            {enviado ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/20 p-3 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="size-4 shrink-0" />
                Recebi seus dados! Já vou te chamar no WhatsApp.
              </div>
            ) : (
              <form onSubmit={enviarLead} className="mt-3 grid gap-2">
                <input
                  type="text"
                  required
                  value={nomeLead}
                  onChange={(e) => setNomeLead(e.target.value)}
                  placeholder="Seu nome completo *"
                  className="h-9 rounded-lg border border-black/15 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400"
                />
                <input
                  type="tel"
                  required
                  value={telLead}
                  onChange={(e) => setTelLead(e.target.value)}
                  placeholder="Seu WhatsApp com DDD *"
                  className="h-9 rounded-lg border border-black/15 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={rendaLead}
                    onChange={(e) => setRendaLead(e.target.value)}
                    placeholder="Renda aprox. (R$)"
                    className="h-9 rounded-lg border border-black/15 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400"
                  />
                  <input
                    type="text"
                    value={interesseLead}
                    onChange={(e) => setInteresseLead(e.target.value)}
                    placeholder="Ex.: 2 quartos / Casa"
                    className="h-9 rounded-lg border border-black/15 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={pendente}
                  className={`mt-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold shadow-sm ${raioBotao}`}
                  style={{ backgroundColor: tema.accent, color: "#111111" }}
                >
                  {pendente ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                  Solicitar simulação gratuita
                </button>
              </form>
            )}
          </div>
        )}

        <p className="pt-2 text-[10px] opacity-60">
          {cartao.empresaNome} · Cartão Digital NT CRM
        </p>
      </div>
    </div>
  );
}
