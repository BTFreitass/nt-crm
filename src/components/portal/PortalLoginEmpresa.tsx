"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  AtSign,
  Building2,
  Calculator,
  Car,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Home,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import type { z } from "zod";
import { loginSchema } from "@/modules/auth/auth.schema";
import { loginAction } from "@/app/(auth)/actions";
import { capturarLeadPortalAction } from "@/app/actions/portal";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { type PortalConfig } from "@/modules/portal/portal-config";
import { AssistenteSiteWidget } from "@/components/portal/AssistenteSiteWidget";
import { Alert, AlertDescription } from "@/components/ui/alert";

export type DadosPortalEmpresa = {
  slug: string;
  nome: string;
  logoUrl: string | null;
  corDestaque: string;
  ehVirtus: boolean;
  portalConfig: PortalConfig;
  empreendimentos: Array<{
    id: string;
    nome: string;
    cidade: string | null;
    uf: string | null;
    tipo: string | null;
  }>;
};

const SERVICOS = [
  {
    icone: Home,
    titulo: "Compra e venda",
    desc: "Encontramos o imóvel certo para você ou o comprador certo para o seu, com avaliação justa e negociação segura.",
  },
  {
    icone: KeyRound,
    titulo: "Locação",
    desc: "Encontramos o imóvel ideal para alugar ou o inquilino certo para o seu, com contrato seguro para os dois lados.",
  },
  {
    icone: CreditCard,
    titulo: "Financiamento imobiliário",
    desc: "Simulamos e acompanhamos seu financiamento junto aos bancos, da análise de crédito à assinatura.",
  },
  {
    icone: Users,
    titulo: "Consórcio (Embracon & Volkswagen)",
    desc: "Parceria oficial Embracon (imóveis) e Consórcio Nacional Volkswagen (veículos): conquiste seu bem sem juros e sem entrada obrigatória.",
  },
  {
    icone: Scale,
    titulo: "Avaliação de imóveis",
    desc: "Descubra quanto vale o seu imóvel hoje, com análise criteriosa do mercado da região.",
  },
  {
    icone: FileCheck2,
    titulo: "Assessoria documental",
    desc: "Escritura, registro, certidões e regularização: cuidamos de cada etapa com transparência.",
  },
];

const OPCOES_INTERESSE = [
  "Compra de imóvel / Financiamento Caixa",
  "Consórcio Embracon (Imóveis)",
  "Consórcio Nacional Volkswagen (Veículos)",
  "Venda ou compra de ágio",
  "Locação de imóvel",
  "Avaliação de imóvel",
] as const;

function formatarTelefoneBr(valor: string) {
  const digitos = valor.replace(/\D/g, "").slice(0, 11);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

export function PortalLoginEmpresa({ empresa }: { empresa: DadosPortalEmpresa }) {
  const router = useRouter();
  const [modalLoginAberto, setModalLoginAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pedir2fa, setPedir2fa] = useState(false);
  const [pendente, startTransition] = useTransition();

  // Estado do formulário de captação de leads direto pro CRM
  const [leadNome, setLeadNome] = useState("");
  const [leadTelefone, setLeadTelefone] = useState("");
  const [leadInteresse, setLeadInteresse] = useState<string>(OPCOES_INTERESSE[0]);
  const [leadEmpreendimentoId, setLeadEmpreendimentoId] = useState("");
  const [leadRenda, setLeadRenda] = useState("");
  const [leadMensagem, setLeadMensagem] = useState("");
  const [leadErro, setLeadErro] = useState<string | null>(null);
  const [leadEnviado, setLeadEnviado] = useState<{ corretorNome: string | null } | null>(null);
  const [enviandoLead, startLeadTransition] = useTransition();

  function irParaContatoComInteresse(interesse: string) {
    setLeadInteresse(interesse);
    setLeadEnviado(null);
    setLeadErro(null);
    const el = document.getElementById("contato");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function enviarLead(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLeadErro(null);
    if (leadNome.trim().length < 2) {
      setLeadErro("Por favor, informe seu nome completo.");
      return;
    }
    if (leadTelefone.replace(/\D/g, "").length < 10) {
      setLeadErro("Informe um WhatsApp válido com DDD.");
      return;
    }
    startLeadTransition(async () => {
      const r = await executarAcaoSegura(() =>
        capturarLeadPortalAction(empresa.slug, {
          nome: leadNome.trim(),
          telefone: leadTelefone.trim(),
          interesse: leadInteresse,
          empreendimentoId: leadEmpreendimentoId || undefined,
          renda: leadRenda.trim() || undefined,
          mensagem: leadMensagem.trim() || undefined,
        }),
      );
      if (!r.ok) {
        setLeadErro(r.erro);
        return;
      }
      setLeadEnviado({ corretorNome: r.data.corretorNome });
      setLeadNome("");
      setLeadTelefone("");
      setLeadRenda("");
      setLeadMensagem("");
      setLeadEmpreendimentoId("");
    });
  }

  // Estado da Calculadora Rápida de Poder de Compra
  const [calcRenda, setCalcRenda] = useState(4500);
  const [calcEntrada, setCalcEntrada] = useState(20000);
  const parcelaMax = Math.round(calcRenda * 0.3);
  const poderFinanciamento = Math.round(parcelaMax * 145 + calcEntrada);
  const cartaConsorcioSugerida = Math.round((parcelaMax * 180) / 1.185 / 5000) * 5000;
  const parcelaConsorcioReduzida = Math.round((cartaConsorcioSugerida * 1.185) / 180 * 0.5);

  const cfg = empresa.portalConfig;
  // 7.9: Nunca exibir depoimentos inventados — somente os cadastrados pela própria empresa.
  const depoimentosExibir = cfg.depoimentos;
  const whatsDigitos = cfg.whatsapp.replace(/\D/g, "");
  const whatsHref = whatsDigitos
    ? `https://wa.me/${whatsDigitos.startsWith("55") ? whatsDigitos : `55${whatsDigitos}`}?text=${encodeURIComponent(
        `Olá! Vim pelo site da ${empresa.nome} e gostaria de falar com um especialista.`,
      )}`
    : null;
  const instaHref = cfg.instagram
    ? cfg.instagram.startsWith("http")
      ? cfg.instagram
      : `https://instagram.com/${cfg.instagram.replace(/^@/, "")}`
    : null;

  const cor = empresa.corDestaque || "#CFA456";
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", senha: "", codigoTotp: "" },
  });

  const enviar = form.handleSubmit((dados) =>
    startTransition(async () => {
      setErro(null);
      const r = await executarAcaoSegura(() => loginAction(dados));
      if (!r.ok) return setErro(r.erro);
      if (r.data.exigeTotp) {
        setPedir2fa(true);
        return;
      }
      if (r.data.destino) {
        router.push(r.data.destino);
        router.refresh();
      }
    }),
  );

  const logoHeader = empresa.ehVirtus
    ? "/brand/emblema-virtus.svg"
    : empresa.logoUrl || null;

  return (
    <div className="min-h-screen bg-[#0E0E0E] text-[#F2EFE8] antialiased selection:bg-[#CFA456]/30">
      {/* Cabeçalho estilo Virtus */}
      <header className="sticky top-0 z-40 border-b border-[#242424] bg-[#0E0E0E]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-3">
            {logoHeader ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={logoHeader} alt={empresa.nome} className="h-10 w-auto object-contain" />
            ) : (
              <div
                className="flex size-10 items-center justify-center rounded-xl text-sm font-extrabold text-[#121212]"
                style={{ backgroundColor: cor }}
              >
                {empresa.nome.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="leading-none">
              <span className="block text-base font-extrabold tracking-[0.18em] uppercase text-[#F2EFE8]">
                {empresa.ehVirtus ? "VIRTUS" : empresa.nome}
              </span>
              <span className="mt-1 block text-[10px] tracking-[0.2em] uppercase text-[#A9A39A]">
                {empresa.ehVirtus ? "Soluções Imobiliárias" : "Portal Exclusivo"}
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-4 text-xs font-medium text-[#C9C3B8] sm:gap-6">
            {cfg.mostrarServicos && (
              <a href="#servicos" className="hidden transition-colors hover:text-white md:inline">
                Serviços
              </a>
            )}
            {cfg.mostrarCalculadora && (
              <a href="#simulador" className="hidden transition-colors hover:text-white md:inline">
                Simulador
              </a>
            )}
            {cfg.mostrarConsorcio && (
              <a href="#consorcio" className="hidden transition-colors hover:text-white md:inline">
                Consórcio
              </a>
            )}
            {empresa.empreendimentos.length > 0 && (
              <a href="#imoveis" className="hidden transition-colors hover:text-white md:inline">
                Imóveis
              </a>
            )}
            <a href="#contato" className="hidden transition-colors hover:text-white md:inline">
              Fale conosco
            </a>
            <Link
              href={`/anuncie/${empresa.slug}`}
              className="hidden transition-colors hover:text-white lg:inline"
            >
              Anuncie seu imóvel
            </Link>
            <Link
              href={`/vitrine/${empresa.slug}`}
              className="hidden rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:bg-white/5 sm:inline-flex"
              style={{ borderColor: cor, color: cor }}
            >
              Vitrine de Imóveis
            </Link>
            <button
              type="button"
              onClick={() => setModalLoginAberto(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2F2D29] bg-[#161616] px-3.5 py-1.5 text-[11px] font-medium text-[#B7B1A6] transition-colors hover:border-[#4A4640] hover:text-[#F2EFE8]"
              title="Acesso restrito para corretores e equipe"
            >
              <Lock className="size-3" />
              <span>Área restrita</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Hero com Login integrado */}
      <section className="relative overflow-hidden border-b border-[#222222]">
        <div
          className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: cor }}
        />
        <div
          className="pointer-events-none absolute -bottom-32 -right-32 size-96 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: cor }}
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          {/* Lado esquerdo: Marca e mensagem institucional */}
          <div className="space-y-6">
            <span
              className="inline-block text-xs font-semibold tracking-[0.22em] uppercase"
              style={{ color: cor }}
            >
              Soluções imobiliárias completas
            </span>

            <h1 className="font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-[#F2EFE8] sm:text-5xl lg:text-6xl">
              {cfg.tituloHero ? (
                cfg.tituloHero
              ) : (
                <>
                  Realizando o sonho da sua{" "}
                  <span style={{ color: cor }}>casa própria</span>
                </>
              )}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#B7B1A6] sm:text-base">
              {cfg.subtituloHero ? (
                cfg.subtituloHero
              ) : (
                <>
                  Compra, venda, locação, ágio, financiamento e consórcio. Soluções imobiliárias completas, com segurança e
                  atendimento sob medida na <strong className="text-[#F2EFE8]">{empresa.nome}</strong>.
                </>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/vitrine/${empresa.slug}`}
                className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold text-[#121212] transition-opacity hover:opacity-90"
                style={{ backgroundColor: cor }}
              >
                <span>Ver imóveis disponíveis</span>
                <ArrowRight className="size-4" />
              </Link>
              <a
                href="#contato"
                className="inline-flex items-center gap-2 rounded-full border border-[#4A4640] px-7 py-3.5 text-sm font-semibold text-[#F2EFE8] transition-colors hover:bg-white/5"
              >
                <MessageSquare className="size-4" style={{ color: cor }} />
                Falar com especialista
              </a>
            </div>
          </div>

          {/* Lado direito: Arte / Logo institucional (igual ao virtus-site) */}
          <div className="flex items-center justify-center">
            {empresa.ehVirtus ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src="/brand/logo-virtus.svg"
                alt="Virtus Soluções Imobiliárias"
                className="w-64 max-w-full drop-shadow-2xl sm:w-80 lg:w-96"
              />
            ) : empresa.logoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={empresa.logoUrl}
                alt={empresa.nome}
                className="max-h-72 w-auto max-w-full object-contain drop-shadow-2xl"
              />
            ) : (
              <div
                className="flex size-56 flex-col items-center justify-center rounded-3xl border border-[#2B2823] bg-[#151515] p-6 text-center shadow-2xl"
              >
                <span className="font-serif text-5xl font-bold" style={{ color: cor }}>
                  {empresa.nome.slice(0, 2).toUpperCase()}
                </span>
                <span className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#B7B1A6]">
                  {empresa.nome}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Modal discreto de Login */}
      {modalLoginAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-login-portal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalLoginAberto(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl border border-[#2B2823] bg-[#151515] p-6 shadow-2xl sm:p-7">
            <button
              type="button"
              onClick={() => setModalLoginAberto(false)}
              aria-label="Fechar"
              className="absolute right-4 top-4 rounded-full p-1.5 text-[#A9A39A] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>

            <div className="mb-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: cor }}>
                <Lock className="size-3.5" /> Área restrita
              </div>
              <h2 id="titulo-login-portal" className="text-xl font-bold text-[#F2EFE8]">
                Entrar na {empresa.ehVirtus ? "Virtus" : empresa.nome}
              </h2>
              <p className="text-xs text-[#A9A39A]">
                {pedir2fa
                  ? "Digite o código de 6 dígitos do seu autenticador (ou código de recuperação)."
                  : "Acesso exclusivo para corretores, correspondentes, gestores e parceiros."}
              </p>
            </div>

            <form onSubmit={enviar} className="grid gap-4" noValidate>
              {erro && (
                <Alert variant="destructive" className="border-red-500/40 bg-red-500/10 text-red-200">
                  <AlertDescription>{erro}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-1.5">
                <label htmlFor="portal-email" className="text-xs font-medium text-[#C9C3B8]">
                  E-mail
                </label>
                <input
                  id="portal-email"
                  type="email"
                  autoComplete="email"
                  autoFocus={!pedir2fa}
                  placeholder="seuemail@empresa.com.br"
                  {...form.register("email")}
                  className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3.5 text-sm text-[#F2EFE8] placeholder:text-[#6E6A63] focus:outline-none focus:ring-2"
                  style={{ ["--tw-ring-color" as string]: cor }}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-red-400">{form.formState.errors.email.message}</p>
                )}
              </div>

              <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="portal-senha" className="text-xs font-medium text-[#C9C3B8]">
                    Senha
                  </label>
                  <Link href="/recuperar-senha" className="text-xs hover:underline" style={{ color: cor }}>
                    Esqueci minha senha
                  </Link>
                </div>
                <input
                  id="portal-senha"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...form.register("senha")}
                  className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3.5 text-sm text-[#F2EFE8] placeholder:text-[#6E6A63] focus:outline-none focus:ring-2"
                />
                {form.formState.errors.senha && (
                  <p className="text-xs text-red-400">{form.formState.errors.senha.message}</p>
                )}
              </div>

              {pedir2fa && (
                <div className="grid gap-1.5 rounded-xl border p-3" style={{ borderColor: `${cor}66`, backgroundColor: `${cor}14` }}>
                  <label htmlFor="portal-totp" className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: cor }}>
                    <ShieldCheck className="size-4" /> Código de verificação (2FA)
                  </label>
                  <input
                    id="portal-totp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    placeholder="000000 ou XXXX-XXXX"
                    {...form.register("codigoTotp")}
                    className="h-10 w-full rounded-lg border border-[#2E2C28] bg-[#0E0E0E] px-3 text-sm text-[#F2EFE8]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={pendente}
                className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#121212] transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: cor }}
              >
                {pendente && <Loader2 className="size-4 animate-spin" />}
                {pedir2fa ? "Confirmar e entrar" : "Entrar no sistema"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Faixa Dourada / Cor da Marca (modelo Virtus) */}
      <div style={{ backgroundColor: cor }} className="text-[#121212]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-5 py-3 text-xs font-bold uppercase tracking-[0.16em]">
          <span>Compra e venda</span>
          <span>Locação</span>
          <span>Financiamento</span>
          <span>Consórcio</span>
          <span>Venda de ágio</span>
          <span>Avaliação</span>
        </div>
      </div>

      {/* Serviços */}
      {cfg.mostrarServicos && (
      <section id="servicos" className="mx-auto max-w-6xl px-5 py-16">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: cor }}>
              O que fazemos
            </span>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F2EFE8]">
              Tudo para o seu imóvel, em um só lugar
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[#B7B1A6]">
            Do primeiro contato à entrega das chaves, a {empresa.nome} cuida de cada etapa com transparência e segurança.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICOS.map((s) => {
            const Icone = s.icone;
            return (
              <div
                key={s.titulo}
                className="rounded-2xl border border-[#262626] bg-[#151515] p-6 transition-colors hover:border-[#3A352C]"
              >
                <Icone className="mb-4 size-6" style={{ color: cor }} />
                <h3 className="text-base font-semibold text-[#F2EFE8]">{s.titulo}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#B7B1A6]">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Calculadora Rápida de Poder de Compra */}
      {cfg.mostrarCalculadora && (
        <section id="simulador" className="border-t border-[#222222] bg-[#131313] py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: cor }}>
                  <Calculator className="size-3.5" /> Simulador instantâneo
                </span>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F2EFE8]">
                  Descubra seu poder de compra em segundos
                </h2>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-[#B7B1A6]">
                Ajuste sua renda familiar e entrada/FGTS para estimar o valor de imóvel no Financiamento Caixa ou carta de Consórcio.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
              <div className="space-y-6 rounded-2xl border border-[#2B2823] bg-[#181818] p-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#C9C3B8]">Renda familiar mensal</span>
                    <span className="font-mono text-base font-bold" style={{ color: cor }}>
                      {calcRenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1800}
                    max={25000}
                    step={200}
                    value={calcRenda}
                    onChange={(e) => setCalcRenda(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#CFA456]"
                  />
                  <div className="flex justify-between text-[10px] text-[#7E7970]">
                    <span>R$ 1.800</span>
                    <span>R$ 25.000</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#C9C3B8]">Entrada + FGTS disponível</span>
                    <span className="font-mono text-base font-bold text-[#F2EFE8]">
                      {calcEntrada.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200000}
                    step={2500}
                    value={calcEntrada}
                    onChange={(e) => setCalcEntrada(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#CFA456]"
                  />
                  <div className="flex justify-between text-[10px] text-[#7E7970]">
                    <span>R$ 0</span>
                    <span>R$ 200.000</span>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-[#8E887E]">
                  * Valores estimados considerando comprometimento de até 30% da renda ({parcelaMax.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}/mês). A aprovação exata depende da análise bancária ou grupo escolhido.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-between rounded-2xl border border-[#2C2822] bg-[#161616] p-6">
                  <div>
                    <span className="rounded-full border border-[#3A352C] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: cor }}>
                      Financiamento Caixa / MCMV
                    </span>
                    <p className="mt-4 text-xs text-[#A9A39A]">Imóvel estimado até</p>
                    <p className="mt-1 font-serif text-3xl font-bold text-[#F2EFE8]">
                      {poderFinanciamento.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
                    </p>
                    <p className="mt-2 text-xs text-[#B7B1A6]">
                      Parcela inicial estimada até{" "}
                      <strong className="text-[#F2EFE8]">
                        {parcelaMax.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
                      </strong>
                      /mês (até 420x).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLeadRenda(calcRenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }));
                      setLeadMensagem(
                        `Simulei no site: renda ${calcRenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })} e entrada/FGTS ${calcEntrada.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}. Quero estudo de Financiamento Caixa.`,
                      );
                      irParaContatoComInteresse("Compra de imóvel / Financiamento Caixa");
                    }}
                    className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold text-[#121212] transition-opacity hover:opacity-90"
                    style={{ backgroundColor: cor }}
                  >
                    Receber estudo Caixa <ArrowRight className="size-3.5" />
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-[#2C2822] bg-[#161616] p-6">
                  <div>
                    <span className="rounded-full border border-[#3A352C] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: cor }}>
                      Consórcio (Sem Juros)
                    </span>
                    <p className="mt-4 text-xs text-[#A9A39A]">Carta de crédito sugerida</p>
                    <p className="mt-1 font-serif text-3xl font-bold text-[#F2EFE8]">
                      {Math.max(80000, cartaConsorcioSugerida).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
                    </p>
                    <p className="mt-2 text-xs text-[#B7B1A6]">
                      Parcela reduzida a partir de{" "}
                      <strong className="text-[#F2EFE8]">
                        {Math.max(450, parcelaConsorcioReduzida).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
                      </strong>
                      /mês (Embracon ou Volkswagen).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLeadRenda(calcRenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }));
                      setLeadMensagem(
                        `Simulei no site: interesse em carta de consórcio próxima a ${Math.max(80000, cartaConsorcioSugerida).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}.`,
                      );
                      irParaContatoComInteresse("Consórcio Embracon (Imóveis)");
                    }}
                    className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#4A4640] py-2.5 text-xs font-semibold text-[#F2EFE8] transition-colors hover:bg-white/5"
                  >
                    Receber estudo Consórcio <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Parceiros Oficiais de Consórcio (Embracon & Volkswagen) */}
      {cfg.mostrarConsorcio && (
      <section id="consorcio" className="border-t border-[#222222] bg-[#111111] py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: cor }}>
                Consórcio · Parceiros Oficiais
              </span>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F2EFE8]">
                Trabalhamos com as maiores administradoras do Brasil
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#B7B1A6]">
              Simule cartas de crédito para imóveis ou veículos com transparência, sem juros bancários e assessoria completa na contemplação.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Parceiro Embracon */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#2C2822] bg-[#161616] p-6 shadow-lg">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]"
                    style={{ backgroundColor: cor }}
                  >
                    <Building2 className="size-3.5" /> Imóveis
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[#A9A39A]">
                    Parceiro Oficial
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/parceiro-embracon.svg"
                    alt="Consórcio Embracon"
                    className="h-12 w-auto rounded-lg shadow-sm"
                  />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-bold text-[#F2EFE8]">Consórcio Embracon</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#B7B1A6]">
                  Especialista em <strong className="text-[#F2EFE8]">cartas de crédito imobiliárias</strong> para compra de
                  casa, apartamento, terreno, construção ou reforma — com uso de FGTS, lance embutido e prazos estendidos.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#262626] pt-4 text-[11px] text-[#C9C3B8]">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Sem juros</span>
                  <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Aceita FGTS</span>
                  <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Lance embutido</span>
                </div>
                <button
                  type="button"
                  onClick={() => irParaContatoComInteresse("Consórcio Embracon (Imóveis)")}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: cor }}
                >
                  Simular carta <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>

            {/* Parceiro Volkswagen */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#2C2822] bg-[#161616] p-6 shadow-lg">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]"
                    style={{ backgroundColor: cor }}
                  >
                    <Car className="size-3.5" /> Veículos
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[#A9A39A]">
                    Parceiro Oficial
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/parceiro-volkswagen.svg"
                    alt="Consórcio Nacional Volkswagen"
                    className="h-12 w-auto rounded-lg shadow-sm"
                  />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-bold text-[#F2EFE8]">Consórcio Nacional Volkswagen</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#B7B1A6]">
                  Referência nacional em <strong className="text-[#F2EFE8]">consórcio de veículos 0 km e seminovos</strong>,
                  com grupos consolidados, parcelas reduzidas e flexibilidade para escolher o carro que você deseja.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#262626] pt-4 text-[11px] text-[#C9C3B8]">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">0 km e seminovos</span>
                  <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Parcela reduzida</span>
                  <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Contemplação estratégica</span>
                </div>
                <button
                  type="button"
                  onClick={() => irParaContatoComInteresse("Consórcio Nacional Volkswagen (Veículos)")}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: cor }}
                >
                  Simular carta <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Depoimentos / Clientes Atendidos */}
      {cfg.mostrarDepoimentos && depoimentosExibir.length > 0 && (
        <section id="depoimentos" className="border-t border-[#222222] bg-[#0F0F0F] py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: cor }}>
                  Clientes atendidos
                </span>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F2EFE8]">
                  Histórias reais de quem realizou com a {empresa.ehVirtus ? "Virtus" : empresa.nome}
                </h2>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {depoimentosExibir.map((d) => (
                <div key={d.id} className="flex flex-col justify-between rounded-2xl border border-[#262626] bg-[#151515] p-6">
                  <div>
                    <div className="mb-3 flex gap-1">
                      {Array.from({ length: d.nota }).map((_, i) => (
                        <Star key={i} className="size-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-xs leading-relaxed text-[#D6D0C4]">“{d.texto}”</p>
                  </div>
                  <div className="mt-5 border-t border-[#262626] pt-3">
                    <p className="text-sm font-semibold text-[#F2EFE8]">{d.autor}</p>
                    <p className="text-[11px] text-[#A9A39A]">{d.perfil}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Imóveis em destaque (puxados automaticamente do CRM da empresa) */}
      {empresa.empreendimentos.length > 0 && (
        <section id="imoveis" className="border-t border-[#222222] bg-[#121212] py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: cor }}>
                  Imóveis em destaque
                </span>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F2EFE8]">
                  Seu próximo endereço
                </h2>
              </div>
              <Link
                href={`/vitrine/${empresa.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                style={{ color: cor }}
              >
                Ver vitrine completa <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {empresa.empreendimentos.map((e) => (
                <Link
                  key={e.id}
                  href={`/vitrine/${empresa.slug}`}
                  className="group rounded-2xl border border-[#262626] bg-[#181818] p-5 transition-colors hover:border-[#4A4640]"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#121212]"
                      style={{ backgroundColor: cor }}
                    >
                      {e.tipo || "Empreendimento"}
                    </span>
                    <Building2 className="size-4 text-[#A9A39A]" />
                  </div>
                  <h3 className="text-base font-semibold text-[#F2EFE8] group-hover:underline">{e.nome}</h3>
                  {(e.cidade || e.uf) && (
                    <p className="mt-1 text-xs text-[#A9A39A]">
                      {[e.cidade, e.uf].filter(Boolean).join(" - ")}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Captação de Leads direto para o CRM */}
      <section id="contato" className="relative overflow-hidden border-t border-[#222222] bg-[#0E0E0E] py-16">
        <div
          className="pointer-events-none absolute -right-24 top-12 size-80 rounded-full opacity-10 blur-3xl"
          style={{ backgroundColor: cor }}
        />
        <div className="relative mx-auto grid max-w-6xl items-start gap-10 px-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: cor }}>
              <Sparkles className="size-3.5" /> Atendimento imediato
            </span>
            <h2 className="font-serif text-3xl font-semibold leading-tight text-[#F2EFE8] sm:text-4xl">
              Fale com um especialista da{" "}
              <span style={{ color: cor }}>{empresa.ehVirtus ? "Virtus" : empresa.nome}</span>
            </h2>
            <p className="text-sm leading-relaxed text-[#B7B1A6]">
              Quer simular seu financiamento Caixa, conhecer opções de consórcio Embracon ou Volkswagen, ou encontrar o imóvel ideal? Preencha seus dados ao lado — seu atendimento entra na hora para nossa equipe.
            </p>
            <ul className="space-y-2.5 pt-2 text-xs text-[#C9C3B8]">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 shrink-0" style={{ color: cor }} />
                Simulação gratuita de financiamento imobiliário e subsídio Minha Casa Minha Vida
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 shrink-0" style={{ color: cor }} />
                Consultoria oficial em Consórcio Embracon (Imóveis) e Volkswagen (Veículos)
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 shrink-0" style={{ color: cor }} />
                Retorno rápido no WhatsApp com um corretor especialista da região
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#2B2823] bg-[#151515] p-6 shadow-2xl sm:p-7">
            {leadEnviado ? (
              <div className="flex flex-col items-center py-6 text-center">
                <div
                  className="mb-4 flex size-14 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${cor}22`, color: cor }}
                >
                  <CheckCircle2 className="size-7" />
                </div>
                <h3 className="font-serif text-2xl font-semibold text-[#F2EFE8]">
                  Solicitação recebida!
                </h3>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-[#B7B1A6]">
                  {leadEnviado.corretorNome ? (
                    <>
                      Seu contato já foi direcionado para <strong className="text-[#F2EFE8]">{leadEnviado.corretorNome}</strong> da equipe {empresa.nome}. Em breve falaremos com você no WhatsApp!
                    </>
                  ) : (
                    <>
                      Nossa equipe da <strong className="text-[#F2EFE8]">{empresa.nome}</strong> já recebeu seus dados e entrará em contato pelo WhatsApp em breve.
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setLeadEnviado(null)}
                  className="mt-6 rounded-full border border-[#3A3630] px-5 py-2 text-xs font-semibold text-[#F2EFE8] transition-colors hover:bg-white/5"
                >
                  Enviar outra solicitação
                </button>
              </div>
            ) : (
              <form onSubmit={enviarLead} className="grid gap-4" noValidate>
                <div>
                  <h3 className="text-lg font-bold text-[#F2EFE8]">Receba uma simulação personalizada</h3>
                  <p className="mt-0.5 text-xs text-[#A9A39A]">
                    Sem compromisso. Seus dados são protegidos e enviados direto ao nosso time.
                  </p>
                </div>

                {leadErro && (
                  <Alert variant="destructive" className="border-red-500/40 bg-red-500/10 text-red-200">
                    <AlertDescription>{leadErro}</AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <label htmlFor="lead-nome" className="text-xs font-medium text-[#C9C3B8]">
                      Seu nome *
                    </label>
                    <input
                      id="lead-nome"
                      type="text"
                      required
                      placeholder="Ex.: Maria Oliveira"
                      value={leadNome}
                      onChange={(e) => setLeadNome(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3.5 text-sm text-[#F2EFE8] placeholder:text-[#6E6A63] focus:outline-none focus:ring-2"
                      style={{ ["--tw-ring-color" as string]: cor }}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label htmlFor="lead-telefone" className="text-xs font-medium text-[#C9C3B8]">
                      WhatsApp com DDD *
                    </label>
                    <input
                      id="lead-telefone"
                      type="tel"
                      required
                      inputMode="tel"
                      placeholder="(61) 99999-9999"
                      value={leadTelefone}
                      onChange={(e) => setLeadTelefone(formatarTelefoneBr(e.target.value))}
                      className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3.5 text-sm text-[#F2EFE8] placeholder:text-[#6E6A63] focus:outline-none focus:ring-2"
                      style={{ ["--tw-ring-color" as string]: cor }}
                    />
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <label htmlFor="lead-interesse" className="text-xs font-medium text-[#C9C3B8]">
                      O que você procura?
                    </label>
                    <select
                      id="lead-interesse"
                      value={leadInteresse}
                      onChange={(e) => setLeadInteresse(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3 text-sm text-[#F2EFE8] focus:outline-none focus:ring-2"
                      style={{ ["--tw-ring-color" as string]: cor }}
                    >
                      {OPCOES_INTERESSE.map((opt) => (
                        <option key={opt} value={opt} className="bg-[#151515] text-[#F2EFE8]">
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-1.5">
                    <label htmlFor="lead-renda" className="text-xs font-medium text-[#C9C3B8]">
                      Renda mensal aprox. <span className="text-[#6E6A63]">(opcional)</span>
                    </label>
                    <input
                      id="lead-renda"
                      type="text"
                      placeholder="Ex.: R$ 4.500"
                      value={leadRenda}
                      onChange={(e) => setLeadRenda(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3.5 text-sm text-[#F2EFE8] placeholder:text-[#6E6A63] focus:outline-none focus:ring-2"
                      style={{ ["--tw-ring-color" as string]: cor }}
                    />
                  </div>
                </div>

                {empresa.empreendimentos.length > 0 && (
                  <div className="grid gap-1.5">
                    <label htmlFor="lead-emp" className="text-xs font-medium text-[#C9C3B8]">
                      Empreendimento de interesse <span className="text-[#6E6A63]">(opcional)</span>
                    </label>
                    <select
                      id="lead-emp"
                      value={leadEmpreendimentoId}
                      onChange={(e) => setLeadEmpreendimentoId(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3 text-sm text-[#F2EFE8] focus:outline-none focus:ring-2"
                      style={{ ["--tw-ring-color" as string]: cor }}
                    >
                      <option value="" className="bg-[#151515] text-[#A9A39A]">
                        Ainda estou pesquisando / Qualquer opção
                      </option>
                      {empresa.empreendimentos.map((e) => (
                        <option key={e.id} value={e.id} className="bg-[#151515] text-[#F2EFE8]">
                          {e.nome}{e.cidade ? ` — ${e.cidade}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-1.5">
                  <label htmlFor="lead-msg" className="text-xs font-medium text-[#C9C3B8]">
                    Detalhes ou dúvida <span className="text-[#6E6A63]">(opcional)</span>
                  </label>
                  <textarea
                    id="lead-msg"
                    rows={2}
                    placeholder="Ex.: Quero simular carta de R$ 200 mil, ou financiamento com uso de FGTS..."
                    value={leadMensagem}
                    onChange={(e) => setLeadMensagem(e.target.value)}
                    className="w-full rounded-xl border border-[#2E2C28] bg-[#0E0E0E] px-3.5 py-2.5 text-sm text-[#F2EFE8] placeholder:text-[#6E6A63] focus:outline-none focus:ring-2"
                    style={{ ["--tw-ring-color" as string]: cor }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={enviandoLead}
                  className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#121212] transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: cor }}
                >
                  {enviandoLead ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    <>
                      <Send className="size-4" />
                      Quero atendimento agora
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Rodapé */}
      <footer className="border-t border-[#222222] py-8 text-center text-xs text-[#A9A39A]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5">
          {(cfg.creci || cfg.endereco || instaHref || whatsHref) && (
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-b border-[#1E1E1E] pb-4 text-xs text-[#C9C3B8] sm:justify-between">
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                {cfg.creci && <span className="font-semibold text-[#F2EFE8]">{cfg.creci}</span>}
                {cfg.endereco && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" style={{ color: cor }} /> {cfg.endereco}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4">
                {instaHref && (
                  <a href={instaHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white">
                    <AtSign className="size-3.5" style={{ color: cor }} /> Instagram
                  </a>
                )}
                {whatsHref && (
                  <a href={whatsHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white">
                    <MessageCircle className="size-3.5 text-emerald-400" /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            © {new Date().getFullYear()} <strong className="text-[#F2EFE8]">{empresa.nome}</strong>. Todos os direitos reservados.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={() => setModalLoginAberto(true)}
              className="inline-flex items-center gap-1 text-[#A9A39A] transition-colors hover:text-[#F2EFE8]"
            >
              <Lock className="size-3" /> Acesso da equipe
            </button>
            <span>
              · Tecnologia{" "}
              <Link href="/" className="font-medium text-[#D6D0C4] transition-colors hover:text-[#F2EFE8] hover:underline">
                NT CRM
              </Link>
              {" · "}
              <a
                href="https://ntlabs.dev.br"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold transition-colors hover:underline"
                style={{ color: cor }}
              >
                NT Labs
              </a>
            </span>
            <span className="inline-flex items-center gap-1.5">
              · Desenvolvido por{" "}
              <a
                href="https://github.com/BTFreitass"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#F2EFE8] transition-colors hover:underline"
                style={{ color: cor }}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="size-3.5 fill-current"
                >
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
                Bruno Freitas
              </a>
            </span>
          </div>
          </div>
        </div>
      </footer>

      {/* Assistente Virtual 3 passos */}
      <AssistenteSiteWidget
        slug={empresa.slug}
        empresaNome={empresa.nome}
        cor={cor}
        whatsHref={whatsHref}
      />

      {/* Botão flutuante de WhatsApp */}
      {whatsHref && (
        <a
          href={whatsHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-xs font-bold text-white shadow-xl shadow-emerald-950/50 transition-transform hover:scale-105 hover:bg-emerald-400"
        >
          <MessageCircle className="size-5" />
          <span className="hidden sm:inline">Falar no WhatsApp</span>
        </a>
      )}
    </div>
  );
}
