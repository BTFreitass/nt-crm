import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  FileSpreadsheet,
  LayoutGrid,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { PAINEIS, TODOS_OS_PERFIS } from "@/lib/paineis";
import { formatarMoeda } from "@/lib/format";
import { listarPlanosSaasEfetivos } from "@/modules/saas/planos.service";
import { buscarEmpresaPorDominio } from "@/modules/portal/dominio.service";
import { Logo } from "@/components/shared/Logo";
import { ShowcaseSistema } from "@/components/landing/ShowcaseSistema";
import { CalculadoraEconomia } from "@/components/landing/CalculadoraEconomia";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const RECURSOS = [
  {
    icone: Building2,
    titulo: "Lançamentos, Revenda e Vitrine Pública",
    texto: "Espelho de vendas em tempo real, tabelas de preço, carteira de revenda com XML (ZAP, VivaReal e OLX) e hotsite público automático (/vitrine) já integrado à roleta.",
  },
  {
    icone: Users,
    titulo: "Roleta, Plantão PDV e Gamificação",
    texto: "Recepção do estande com Corretor da Vez, webhooks Meta Ads, templates de WhatsApp em 1 clique e ranking de metas de VGV com pódio em tempo real.",
  },
  {
    icone: ShieldCheck,
    titulo: "Crédito, Repasse e Comissões",
    texto: "Painel exclusivo do correspondente bancário (CCA), chat interno, kanban de repasses, regras de comissão, lotes de pagamento, distrato e cessão.",
  },
  {
    icone: LayoutGrid,
    titulo: "Portal do Cliente e Pós-venda",
    texto: "Unidades, 2ª via de boletos, evolução da obra por etapa, chamados de assistência técnica com vistoria e pesquisas de satisfação NPS.",
  },
  {
    icone: Sparkles,
    titulo: "IA + Match Inteligente + Proposta PDF",
    texto: "SDR IA, leitura automática de documentos, radar que cruza a renda do lead com os imóveis disponíveis (com parcela estimada) e propostas em PDF.",
  },
  {
    icone: FileSpreadsheet,
    titulo: "Multi-empresa SaaS e Relatórios",
    texto: "Isolamento total de dados, 2FA, importador CSV, relatórios gerenciais exportáveis para Excel e conformidade LGPD.",
  },
];

const PASSOS = [
  {
    num: "01",
    titulo: "Crie sua conta em 1 minuto",
    texto: "Cadastre sua imobiliária ou incorporadora sem cartão de crédito. O sistema já nasce com workflow, contrato padrão e 6 painéis prontos.",
  },
  {
    num: "02",
    titulo: "Importe sua base e empreendimentos",
    texto: "Suba seus leads por planilha CSV com deduplicação automática, cadastre suas unidades em lote e ative o feed XML dos portais.",
  },
  {
    num: "03",
    titulo: "Equipe vendendo no mesmo dia",
    texto: "Ative a roleta de leads, o plantão PDV, o painel do correspondente e acompanhe VGV, repasses, comissões e pós-venda em tempo real.",
  },
];

const COMPARATIVO = [
  { recurso: "Taxa de implantação / setup", ntcrm: "Grátis (R$ 0)", tradicional: "R$ 2.000 a R$ 8.000+", destaque: true },
  { recurso: "6 painéis inclusos (Gestor, Corretor, CCA, PDV, Cliente)", ntcrm: "Incluso em todos", tradicional: "Cobrado por módulo" },
  { recurso: "Lançamentos + Revenda XML + Vitrine Pública (/vitrine)", ntcrm: "Tudo incluso", tradicional: "Site + 2 CRMs separados" },
  { recurso: "Match Inteligente por renda + Metas & Gamificação + IA", ntcrm: "Incluso", tradicional: "Adicional pago à parte" },
  { recurso: "Plano Ilimitado (usuários, leads e obras)", ntcrm: "R$ 599/mês fixo", tradicional: "R$ 1.500 a R$ 3.500+/mês", destaque: true },
  { recurso: "Fidelidade ou multa de cancelamento", ntcrm: "Sem fidelidade", tradicional: "Contrato de 12 meses" },
];

const FAQS = [
  {
    p: "Preciso cadastrar cartão de crédito para os 14 dias grátis?",
    r: "Não. Você cria sua conta em menos de 1 minuto, testa todos os 6 painéis sem custo e só escolhe um plano pago se decidir continuar.",
  },
  {
    p: "Consigo trazer meus leads e clientes de outro CRM ou planilha?",
    r: "Sim! O NT CRM possui importador nativo de planilhas CSV com modelo pronto, deduplicação automática por CPF/telefone/e-mail e distribuição direto na roleta.",
  },
  {
    p: "Os dados da minha imobiliária ficam isolados de outras empresas?",
    r: "100% isolados. A arquitetura é multi-empresa (multi-tenant) desde a base, com escopo obrigatório por empresa e por perfil, auditoria completa e conformidade com a LGPD.",
  },
  {
    p: "Como funciona a condição de Clientes Fundadores (10 primeiras imobiliárias)?",
    r: "As 10 primeiras imobiliárias que assinarem garantem os valores de lançamento (R$ 149 / R$ 349 / R$ 599) congelados por 12 meses inteiros, sem reajuste no primeiro ano e sem fidelidade.",
  },
  {
    p: "Tem taxa de implantação ou fidelidade?",
    r: "Zero taxa de implantação no modo self-service e sem contrato de fidelidade. Se sua equipe preferir migração assistida e treinamento ao vivo, oferecemos o Setup Assistido opcional por R$ 490 (taxa única).",
  },
  {
    p: "O NT CRM tem robô de IA respondendo no WhatsApp 24/7?",
    r: "Todos os planos já incluem SDR IA no painel + Match Inteligente + WhatsApp em 1 clique. O módulo opcional SDR IA no WhatsApp 24/7 via API Oficial da Meta (+R$ 149/mês) está em lista prioritária para clientes fundadores.",
  },
  {
    p: "Funciona no celular para corretores na rua e no estande?",
    r: "Sim! O NT CRM é responsivo e instalável como aplicativo (PWA) no Android e iOS, ideal para usar no plantão, visitas ao decorado e atendimento via WhatsApp.",
  },
];

export default async function Home() {
  const session = await auth();
  const u = session?.user;
  if (u?.id) {
    if (u.superAdmin) redirect("/super-admin");
    if (u.perfilAtivo) redirect(PAINEIS[u.perfilAtivo].rota);
    if (u.perfis.length === 1) redirect(PAINEIS[u.perfis[0]].rota);
    redirect("/escolher-painel");
  }

  const reqHeaders = await headers();
  const hostAtual = reqHeaders.get("x-forwarded-host") ?? reqHeaders.get("host");
  const empresaDominio = await buscarEmpresaPorDominio(hostAtual);
  if (empresaDominio) {
    redirect(`/entrar/${empresaDominio.slug}`);
  }

  const planos = await listarPlanosSaasEfetivos();
  const planosPagos = planos.filter((p) => p.valorMensal > 0);
  const resumoPrecosAtuais = planosPagos.map((p) => formatarMoeda(p.valorMensal)).join(" / ");
  const planosComNormal = planosPagos.filter((p) => p.valorNormalMensal && p.valorNormalMensal > p.valorMensal);
  const resumoPrecosNormais = planosComNormal.map((p) => formatarMoeda(p.valorNormalMensal!)).join(" / ");
  const planoIlimitado = planos.find((p) => p.codigo === "ilimitado") ?? planos[planos.length - 1];
  const comparativoDinamico = COMPARATIVO.map((row) =>
    row.destaque && planoIlimitado
      ? { ...row, ntcrm: `${formatarMoeda(planoIlimitado.valorMensal)}/mês fixo` }
      : row,
  );
  const faqsDinamicos = FAQS.map((f) =>
    f.p.includes("Clientes Fundadores")
      ? {
          ...f,
          r: `As 10 primeiras imobiliárias que assinarem garantem os valores de lançamento (${resumoPrecosAtuais}) congelados por 12 meses inteiros, sem reajuste no primeiro ano e sem fidelidade.`,
        }
      : f,
  );

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Cabeçalho glass escuro combinando com o Hero */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0c10]/90 text-white backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" aria-label="NT CRM">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-zinc-400 md:flex">
            <a href="#preview" className="transition-colors hover:text-white">
              Ver por dentro
            </a>
            <a href="#paineis" className="transition-colors hover:text-white">
              6 Painéis
            </a>
            <a href="#recursos" className="transition-colors hover:text-white">
              Recursos
            </a>
            <a href="#planos" className="transition-colors hover:text-white">
              Planos
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="text-zinc-200 hover:bg-white/10 hover:text-white">
              <Link href="/login">Entrar</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/cadastro">Testar grátis</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero escuro estilo NT Labs + Showcase interativo do sistema */}
        <section
          id="preview"
          className="relative overflow-hidden border-b border-zinc-800 bg-[#0b0c10] px-4 pt-16 pb-20 text-white"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 65% 45% at 50% 0%, rgba(227, 38, 28, 0.22), transparent 70%), radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 24px 24px",
          }}
        >
          <div className="mx-auto max-w-5xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3.5 py-1 text-xs font-medium text-red-300">
              <Sparkles className="size-3.5" />
              CRM Imobiliário Completo · Multi-empresa · Instalável no celular (PWA)
            </span>
            <h1 className="mx-auto mt-5 max-w-4xl text-4xl font-bold tracking-tight sm:text-6xl">
              Do primeiro lead à entrega das chaves,{" "}
              <span className="bg-gradient-to-r from-[#e3261c] to-rose-400 bg-clip-text text-transparent">
                tudo em um só lugar.
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-zinc-400 sm:text-lg">
              Espelho de vendas, correspondente bancário, plantão PDV, roleta de leads, comissões, Portal do Cliente e IA em uma única plataforma feita para imobiliárias e incorporadoras.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-11 px-6 shadow-lg shadow-primary/25">
                <Link href="/cadastro">
                  Começar 14 dias grátis <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-11 border-white/15 bg-white/5 px-6 text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/vitrine/nt" target="_blank">
                  Ver Vitrine ao vivo
                </Link>
              </Button>
            </div>
            <p className="mt-3 text-xs text-zinc-500">Sem cartão de crédito · Ative sua empresa em menos de 1 minuto</p>

            {/* Showcase interativo das telas do sistema */}
            <ShowcaseSistema />
          </div>
        </section>

        {/* Faixa de indicadores */}
        <section className="border-b bg-muted/40 py-8 px-4">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 text-center sm:grid-cols-4">
            {[
              { num: "6", label: "Painéis integrados" },
              { num: "100%", label: "Isolamento multi-empresa" },
              { num: "XML + IA", label: "Portais e atendimento" },
              { num: "14 dias", label: "Avaliação gratuita" },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-2xl font-bold text-primary sm:text-3xl">{item.num}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Como funciona em 3 passos */}
        <section className="border-b py-16 px-4">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <Badge variant="outline" className="mb-2">
                Implantação imediata
              </Badge>
              <h2 className="text-2xl font-bold sm:text-3xl">Comece a operar em 3 passos simples</h2>
              <p className="mt-2 text-sm text-muted-foreground">Sem semanas de consultoria e sem dor de cabeça para migrar sua equipe.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {PASSOS.map((passo) => (
                <Card key={passo.num} className="relative overflow-hidden">
                  <CardHeader>
                    <span className="text-3xl font-black text-primary/20">{passo.num}</span>
                    <CardTitle className="mt-1 text-base">{passo.titulo}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">{passo.texto}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 6 Painéis */}
        <section id="paineis" className="py-18 px-4">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <Badge variant="outline" className="mb-2">
                Arquitetura unificada
              </Badge>
              <h2 className="text-2xl font-bold sm:text-3xl">Um único sistema, 6 painéis dedicados</h2>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
                Cada perfil acessa exatamente o que precisa com escopo de dados próprio — e o Gestor alterna entre todos os painéis em 1 clique.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TODOS_OS_PERFIS.map((p, idx) => (
                <Card key={p} className="transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  <CardHeader>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                        0{idx + 1}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        {PAINEIS[p].rota}
                      </Badge>
                    </div>
                    <CardTitle className="text-base">{PAINEIS[p].nome}</CardTitle>
                    <CardDescription>{PAINEIS[p].descricao}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Recursos */}
        <section id="recursos" className="border-y bg-muted/30 py-18 px-4">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <Badge variant="outline" className="mb-2">
                Ciclo completo
              </Badge>
              <h2 className="text-2xl font-bold sm:text-3xl">Tudo que sua operação imobiliária precisa</h2>
              <p className="mt-2 text-sm text-muted-foreground">Substitua planilhas e ferramentas desconectadas por um fluxo integrado.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {RECURSOS.map((r) => (
                <Card key={r.titulo} className="transition-all hover:border-primary/40 hover:shadow-sm">
                  <CardHeader>
                    <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <r.icone className="size-5" />
                    </div>
                    <CardTitle className="text-base">{r.titulo}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">{r.texto}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Comparativo NT CRM vs CRMs tradicionais */}
        <section className="py-16 px-4">
          <div className="mx-auto max-w-5xl">
            <div className="mb-10 text-center">
              <Badge variant="outline" className="mb-2">
                Comparativo transparente
              </Badge>
              <h2 className="text-2xl font-bold sm:text-3xl">NT CRM vs. CRMs imobiliários tradicionais</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Entregue o fluxo completo para sua equipe sem pagar taxa de implantação nem adicionais por módulo.
              </p>
            </div>
            <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5">O que você precisa</th>
                    <th className="px-5 py-3.5 text-primary font-bold">NT CRM</th>
                    <th className="px-5 py-3.5">CRMs tradicionais (ex.: CV)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {comparativoDinamico.map((linha) => (
                    <tr key={linha.recurso} className={linha.destaque ? "bg-primary/5" : ""}>
                      <td className="px-5 py-3.5 font-medium">{linha.recurso}</td>
                      <td className="px-5 py-3.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="size-4 shrink-0" /> {linha.ntcrm}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <X className="size-4 shrink-0 text-destructive/70" /> {linha.tradicional}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Calculadora interativa de economia */}
            <CalculadoraEconomia />
          </div>
        </section>

        {/* Planos */}
        <section id="planos" className="py-18 px-4">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center">
              <Badge variant="outline" className="mb-2">
                Condição de Lançamento · Clientes Fundadores
              </Badge>
              <h2 className="text-2xl font-bold sm:text-3xl">Planos transparentes</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Comece grátis por 14 dias e evolua conforme sua equipe cresce.
              </p>
            </div>

            {/* Faixa de urgência: 10 primeiras imobiliárias com preço fixo por 1 ano */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/35 bg-primary/[0.06] px-5 py-4">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Oferta para as 10 primeiras imobiliárias: preço fixo garantido por 1 ano (até 40% OFF)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Quem entrar agora trava {resumoPrecosAtuais} sem reajuste por 12 meses.
                    {resumoPrecosNormais
                      ? ` Após as 10 primeiras vagas, entram os valores normais de tabela (${resumoPrecosNormais}/mês).`
                      : ""}
                  </p>
                </div>
              </div>
              <Button asChild size="sm" className="shrink-0">
                <Link href="/cadastro">Garantir vaga de fundador</Link>
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {planos.map((p) => {
                const destaque = p.codigo === "ilimitado";
                const descontoPct =
                  p.valorNormalMensal && p.valorMensal > 0
                    ? Math.round(((p.valorNormalMensal - p.valorMensal) / p.valorNormalMensal) * 100)
                    : 0;
                return (
                  <Card key={p.codigo} className={destaque ? "border-primary ring-1 ring-primary/30 shadow-md" : ""}>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between text-base">
                        {p.nome}
                        {destaque && <Badge>Melhor custo-benefício</Badge>}
                        {p.codigo === "profissional" && <Badge variant="secondary">Popular</Badge>}
                      </CardTitle>
                      <CardDescription>{p.descricao}</CardDescription>
                      <div className="pt-2">
                        {p.valorNormalMensal ? (
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-muted-foreground line-through">
                              {formatarMoeda(p.valorNormalMensal)}/mês
                            </span>
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                              -{descontoPct}% Fundadores
                            </span>
                          </div>
                        ) : (
                          <div className="h-4" />
                        )}
                        <p className="mt-0.5 text-2xl font-bold">
                          {p.valorMensal === 0 ? "Grátis" : `${formatarMoeda(p.valorMensal)}/mês`}
                        </p>
                        {p.valorNormalMensal && (
                          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              Fixo por 1 ano (10 primeiras)
                            </span>
                            <br />
                            Preço normal após: <strong className="text-foreground">{formatarMoeda(p.valorNormalMensal)}/mês</strong>
                          </p>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                      <ul className="grid gap-1.5 text-xs text-muted-foreground">
                        {p.destaques.map((d) => (
                          <li key={d} className="flex items-center gap-1.5">
                            <Check className="size-3.5 text-emerald-600" /> {d}
                          </li>
                        ))}
                      </ul>
                      <Button asChild size="sm" variant={destaque ? "default" : "outline"} className="w-full">
                        <Link href="/cadastro">Começar agora</Link>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Serviços e módulos opcionais transparentes */}
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">Setup Assistido &amp; Treinamento ao Vivo</p>
                    <Badge variant="outline" className="text-[10px]">Opcional</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Prefere não configurar sozinho? Fazemos a migração da sua planilha, tabela de preços e treinamento online da equipe.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base font-bold">R$ 490</p>
                  <p className="text-[11px] text-muted-foreground">taxa única</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">Add-on SDR IA no WhatsApp 24/7</p>
                    <Badge variant="secondary" className="text-[10px]">API Oficial Meta</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Atendimento automático 24h no WhatsApp oficial da sua imobiliária qualificando leads e agendando visitas. Prioridade para fundadores.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base font-bold">+R$ 149/mês</p>
                  <p className="text-[11px] text-muted-foreground">opcional</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t bg-muted/30 py-16 px-4">
          <div className="mx-auto max-w-3xl">
            <div className="mb-8 text-center">
              <Badge variant="outline" className="mb-2">
                Dúvidas frequentes
              </Badge>
              <h2 className="text-2xl font-bold sm:text-3xl">Perguntas frequentes</h2>
            </div>
            <div className="grid gap-3">
              {faqsDinamicos.map((item) => (
                <details
                  key={item.p}
                  className="group rounded-xl border bg-background px-5 py-4 text-sm transition-colors open:border-primary/40"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    <span>{item.p}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 leading-relaxed text-muted-foreground">{item.r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="px-4 py-16">
          <div
            className="mx-auto max-w-5xl rounded-2xl border border-zinc-800 bg-[#0b0c10] px-6 py-12 text-center text-white shadow-xl"
            style={{
              backgroundImage: "radial-gradient(ellipse 60% 80% at 50% 100%, rgba(227, 38, 28, 0.25), transparent 70%)",
            }}
          >
            <h2 className="text-2xl font-bold sm:text-3xl">Pronto para organizar suas vendas de ponta a ponta?</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400">
              Crie a conta da sua imobiliária agora mesmo com 14 dias grátis, workflow pronto e todos os 6 painéis liberados.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/cadastro">
                  Criar conta grátis <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200"
              >
                <a
                  href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_COMERCIAL || "5579999990000"}?text=${encodeURIComponent("Olá! Quero conhecer o NT CRM para minha imobiliária.")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="size-4" /> Falar no WhatsApp
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Botão flutuante de WhatsApp comercial */}
      <a
        href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_COMERCIAL || "5579999990000"}?text=${encodeURIComponent("Olá! Quero conhecer o NT CRM para minha imobiliária.")}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar com consultor no WhatsApp"
        className="fixed right-5 bottom-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-emerald-900/40 transition-transform hover:scale-105 hover:bg-emerald-700"
      >
        <MessageCircle className="size-4" />
        <span className="hidden sm:inline">Falar no WhatsApp</span>
      </a>

      {/* Rodapé estilo NT Labs */}
      <footer
        className="border-t border-zinc-800 bg-[#0b0c10] text-zinc-400"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm">
          <a
            href="https://ntlabs.dev.br"
            target="_blank"
            rel="noreferrer"
            aria-label="NT Labs"
            className="flex items-center transition-opacity hover:opacity-90"
          >
            <Logo compacto />
          </a>

          <p className="text-center text-xs text-zinc-400 sm:text-sm">
            © {new Date().getFullYear()} NT Labs · Desenvolvido por{" "}
            <a
              href="https://ntlabs.dev.br"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-white underline underline-offset-4 hover:text-primary"
            >
              Bruno Freitas
            </a>
          </p>

          <div className="flex flex-wrap gap-4 text-xs">
            <Link href="/termos" className="hover:text-white hover:underline">
              Termos de Uso
            </Link>
            <Link href="/privacidade" className="hover:text-white hover:underline">
              Privacidade (LGPD)
            </Link>
            <Link href="/login" className="hover:text-white hover:underline">
              Entrar
            </Link>
            <Link href="/cadastro" className="hover:text-white hover:underline">
              Criar conta
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
