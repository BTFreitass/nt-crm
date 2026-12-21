"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Building2,
  Car,
  CreditCard,
  FileCheck2,
  Home,
  KeyRound,
  Loader2,
  Lock,
  Scale,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import type { z } from "zod";
import { loginSchema } from "@/modules/auth/auth.schema";
import { loginAction } from "@/app/(auth)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";

export type DadosPortalEmpresa = {
  slug: string;
  nome: string;
  logoUrl: string | null;
  corDestaque: string;
  ehVirtus: boolean;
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

export function PortalLoginEmpresa({ empresa }: { empresa: DadosPortalEmpresa }) {
  const router = useRouter();
  const [modalLoginAberto, setModalLoginAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pedir2fa, setPedir2fa] = useState(false);
  const [pendente, startTransition] = useTransition();

  const cor = empresa.corDestaque || "#CFA456";
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", senha: "", codigoTotp: "" },
  });

  const enviar = form.handleSubmit((dados) =>
    startTransition(async () => {
      setErro(null);
      const r = await loginAction(dados);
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
            <a href="#servicos" className="hidden transition-colors hover:text-white md:inline">
              Serviços
            </a>
            <a href="#consorcio" className="hidden transition-colors hover:text-white md:inline">
              Consórcio
            </a>
            {empresa.empreendimentos.length > 0 && (
              <a href="#imoveis" className="hidden transition-colors hover:text-white md:inline">
                Imóveis
              </a>
            )}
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
              Realizando o sonho da sua{" "}
              <span style={{ color: cor }}>casa própria</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#B7B1A6] sm:text-base">
              Compra, venda, locação, ágio, financiamento e consórcio. Soluções imobiliárias completas, com segurança e
              atendimento sob medida na <strong className="text-[#F2EFE8]">{empresa.nome}</strong>.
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
                href="#servicos"
                className="inline-flex items-center gap-2 rounded-full border border-[#4A4640] px-7 py-3.5 text-sm font-semibold text-[#F2EFE8] transition-colors hover:bg-white/5"
              >
                Conhecer serviços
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

      {/* Parceiros Oficiais de Consórcio (Embracon & Volkswagen) */}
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
              <div className="mt-5 flex flex-wrap gap-2 border-t border-[#262626] pt-4 text-[11px] text-[#C9C3B8]">
                <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Sem juros</span>
                <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Aceita FGTS</span>
                <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Lance embutido</span>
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
              <div className="mt-5 flex flex-wrap gap-2 border-t border-[#262626] pt-4 text-[11px] text-[#C9C3B8]">
                <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">0 km e seminovos</span>
                <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Parcela reduzida</span>
                <span className="rounded-full border border-[#2F2D29] bg-[#0E0E0E] px-3 py-1">Contemplação estratégica</span>
              </div>
            </div>
          </div>
        </div>
      </section>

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

      {/* Rodapé */}
      <footer className="border-t border-[#222222] py-8 text-center text-xs text-[#A9A39A]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5">
          <span>
            © {new Date().getFullYear()} <strong className="text-[#F2EFE8]">{empresa.nome}</strong>. Todos os direitos reservados.
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setModalLoginAberto(true)}
              className="inline-flex items-center gap-1 text-[#A9A39A] transition-colors hover:text-[#F2EFE8]"
            >
              <Lock className="size-3" /> Acesso da equipe
            </button>
            <span>· Tecnologia NT CRM</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
