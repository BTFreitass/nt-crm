"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Building2,
  CreditCard,
  FileCheck2,
  Home,
  KeyRound,
  Loader2,
  Lock,
  Scale,
  ShieldCheck,
  Users,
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
    titulo: "Consórcio",
    desc: "Planeje sua casa ou veículo com parcelas que cabem no orçamento e sem entrada obrigatória.",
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

          <nav className="hidden items-center gap-6 text-xs font-medium text-[#C9C3B8] md:flex">
            <a href="#servicos" className="transition-colors hover:text-white">
              Serviços
            </a>
            {empresa.empreendimentos.length > 0 && (
              <a href="#imoveis" className="transition-colors hover:text-white">
                Imóveis
              </a>
            )}
            <Link
              href={`/vitrine/${empresa.slug}`}
              className="rounded-full border px-4 py-2 text-xs font-semibold transition-colors hover:bg-white/5"
              style={{ borderColor: cor, color: cor }}
            >
              Vitrine de Imóveis
            </Link>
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

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
          {/* Lado esquerdo: Marca e mensagem institucional */}
          <div className="space-y-6">
            <span
              className="inline-block text-xs font-semibold tracking-[0.22em] uppercase"
              style={{ color: cor }}
            >
              Soluções imobiliárias completas
            </span>

            <h1 className="font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-[#F2EFE8] sm:text-5xl">
              Realizando o sonho da sua{" "}
              <span style={{ color: cor }}>casa própria</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#B7B1A6] sm:text-base">
              Compra, venda, locação, ágio, financiamento e consórcio. Acesse o portal exclusivo da{" "}
              <strong className="text-[#F2EFE8]">{empresa.nome}</strong> para gerenciar leads, pastas de crédito,
              simulações e vendas em tempo real.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/vitrine/${empresa.slug}`}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-[#121212] transition-opacity hover:opacity-90"
                style={{ backgroundColor: cor }}
              >
                <span>Ver imóveis disponíveis</span>
                <ArrowRight className="size-4" />
              </Link>
              <a
                href="#servicos"
                className="inline-flex items-center gap-2 rounded-full border border-[#4A4640] px-6 py-3 text-sm font-semibold text-[#F2EFE8] transition-colors hover:bg-white/5"
              >
                Conhecer serviços
              </a>
            </div>

            {empresa.ehVirtus && (
              <div className="hidden pt-2 lg:block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/logo-virtus.svg"
                  alt="Virtus Soluções Imobiliárias"
                  className="h-24 w-auto opacity-85"
                />
              </div>
            )}
          </div>

          {/* Lado direito: Card de Login exclusivo */}
          <div className="rounded-2xl border border-[#2B2823] bg-[#151515]/95 p-6 shadow-2xl sm:p-8">
            <div className="mb-6 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: cor }}>
                <Lock className="size-3.5" /> Acesso ao Sistema
              </div>
              <h2 className="text-xl font-bold text-[#F2EFE8]">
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
      </section>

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
          <span>Tecnologia NT CRM</span>
        </div>
      </footer>
    </div>
  );
}
