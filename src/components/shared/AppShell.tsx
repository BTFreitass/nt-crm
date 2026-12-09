import Link from "next/link";
import { MessageSquare } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { Logo } from "@/components/shared/Logo";
import { TopMenu } from "@/components/shared/TopMenu";
import { BuscaGlobal } from "@/components/shared/BuscaGlobal";
import { AjudaContextual } from "@/components/shared/AjudaContextual";
import { CalculadoraRapida } from "@/components/shared/CalculadoraRapida";
import { BotaoPrivacidade } from "@/components/shared/BotaoPrivacidade";
import { RastreadorAcesso } from "@/components/shared/UltimosAcessos";
import { BarraMobile } from "@/components/shared/BarraMobile";
import { SinoNotificacoes } from "@/components/shared/SinoNotificacoes";
import { MenuUsuario } from "@/components/shared/MenuUsuario";
import { SeletorPainel } from "@/components/shared/SeletorPainel";
import { PAINEIS, menuDoPainel, perfisAcessiveis } from "@/lib/paineis";
import { exigirContexto, auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listarNotificacoes } from "@/modules/notificacoes/notificacoes.service";
import { escolherPainelAction } from "@/app/actions/shell";

/** Moldura comum dos 6 painéis: menu superior, busca, notificações e avatar. */
export async function AppShell({ perfil, children }: { perfil: Perfil; children: React.ReactNode }) {
  const ctx = await exigirContexto(perfil);
  const [session, notificacoes, empresa] = await Promise.all([
    auth(),
    listarNotificacoes(ctx),
    prisma.empresa.findUnique({ where: { id: ctx.empresaId }, select: { nome: true, logoUrl: true, corPrimaria: true } }),
  ]);
  const perfisUsuario = session?.user.perfis ?? [perfil];
  const ehSuperAdmin = Boolean(session?.user.superAdmin);
  const perfis = perfisAcessiveis(perfisUsuario, ehSuperAdmin);
  const painel = PAINEIS[perfil];
  const mensagensNaoLidas = notificacoes.itens.filter(
    (n) => !n.lida && (n.titulo.toLowerCase().includes("mensagem") || n.link?.includes("pre-cadastros") || n.link?.includes("repasses") || n.link?.includes("mensagens")),
  ).length;

  const estiloMarca =
    empresa?.corPrimaria && /^#[0-9a-fA-F]{6}$/.test(empresa.corPrimaria)
      ? ({ ["--primary" as string]: empresa.corPrimaria } as React.CSSProperties)
      : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-muted/30" style={estiloMarca}>
      <header className="no-print sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-4">
          <Link href={painel.rota} className="flex items-center gap-2" aria-label="Início">
            {empresa?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={empresa.logoUrl} alt={empresa.nome} className="h-8 max-w-32 object-contain" />
            ) : (
              <>
                <Logo className="hidden sm:inline-flex" />
                <Logo compacto className="sm:hidden" />
              </>
            )}
          </Link>
          <SeletorPainel perfilAtual={perfil} perfisDisponiveis={perfis} ehAdmin={ehSuperAdmin} />
          <TopMenu itens={menuDoPainel(perfil)} />
          <div className="ml-auto flex items-center gap-1">
            <BuscaGlobal perfil={perfil} />
            {(perfil === "GESTOR" ||
              perfil === "COORDENADOR" ||
              perfil === "IMOBILIARIA" ||
              perfil === "CORRETOR" ||
              perfil === "CORRESPONDENTE" ||
              perfil === "CONSORCIO") && (
              <Link
                href={`${painel.rota}/mensagens`}
                title="Central de Mensagens: converse direto com Correspondente, Gestor e Corretores"
                aria-label="Central de Mensagens"
                className="relative inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <MessageSquare className="size-4" />
                {mensagensNaoLidas > 0 && (
                  <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
                    {mensagensNaoLidas > 9 ? "9+" : mensagensNaoLidas}
                  </span>
                )}
              </Link>
            )}
            <CalculadoraRapida />
            <BotaoPrivacidade />
            <AjudaContextual />
            <SinoNotificacoes
              perfil={perfil}
              naoLidas={notificacoes.naoLidas}
              itens={notificacoes.itens.map((n) => ({
                id: n.id,
                titulo: n.titulo,
                texto: n.texto,
                link: n.link,
                lida: n.lida,
                criadoEm: n.criadoEm.toISOString(),
              }))}
            />
            <MenuUsuario
              nome={ctx.nome}
              email={ctx.email}
              perfilAtual={perfil}
              perfis={perfis}
              superAdmin={Boolean(session?.user.superAdmin)}
            />
          </div>
        </div>
      </header>
      {ehSuperAdmin && perfil !== "GESTOR" && (
        <div className="no-print border-b bg-primary/5">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-4 py-1.5 text-xs">
            <span className="text-muted-foreground">
              Modo Super-Admin: visualizando o painel <strong className="text-foreground">{painel.nome}</strong>.
            </span>
            <div className="flex items-center gap-4">
              <Link href="/super-admin" className="font-medium text-muted-foreground hover:text-foreground hover:underline">
                Painel Super-Admin
              </Link>
              <form action={escolherPainelAction.bind(null, "GESTOR")}>
                <button type="submit" className="font-medium text-primary hover:underline">
                  Voltar ao painel Gestor →
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
      <RastreadorAcesso perfil={perfil} />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 pb-20 md:pb-6">{children}</main>
      <BarraMobile perfil={perfil} />
    </div>
  );
}
