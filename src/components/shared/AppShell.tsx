import Link from "next/link";
import { MessageSquare } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { Logo } from "@/components/shared/Logo";
import { TopMenu } from "@/components/shared/TopMenu";
import { SidebarNavegacao } from "@/components/shared/SidebarNavegacao";
import { AplicadorCorMarca } from "@/components/shared/AplicadorCorMarca";
import { BuscaGlobal } from "@/components/shared/BuscaGlobal";
import { AjudaContextual } from "@/components/shared/AjudaContextual";
import { TourSistema } from "@/components/shared/TourSistema";
import { CalculadoraRapida } from "@/components/shared/CalculadoraRapida";
import { BotaoPrivacidade } from "@/components/shared/BotaoPrivacidade";
import { RastreadorAcesso } from "@/components/shared/UltimosAcessos";
import { BarraMobile } from "@/components/shared/BarraMobile";
import { SinoNotificacoes } from "@/components/shared/SinoNotificacoes";
import { NovidadesSistema } from "@/components/shared/NovidadesSistema";
import { ChatErrosSistema } from "@/components/shared/ChatErrosSistema";
import { InstaladorPwa } from "@/components/shared/InstaladorPwa";
import { BotaoPushPwa } from "@/components/shared/BotaoPushPwa";
import { ModalPromocaoFogos } from "@/components/shared/ModalPromocaoFogos";
import { BotaoOnlineRoleta } from "@/components/shared/BotaoOnlineRoleta";
import { MenuUsuario } from "@/components/shared/MenuUsuario";
import { MenuFerramentasTopo } from "@/components/shared/MenuFerramentasTopo";
import { prisma } from "@/lib/prisma";
import { SeletorPainel } from "@/components/shared/SeletorPainel";
import { PAINEIS, menuDoPainel, perfisAcessiveis } from "@/lib/paineis";
import { estiloMarcaWhiteLabel } from "@/lib/cor-marca";
import { obterModulosDesativadosEfetivos } from "@/lib/modulos";
import { exigirContexto, auth, obterMarcaEmpresaSessao } from "@/lib/auth";
import { contarNotificacoesNaoLidas } from "@/modules/notificacoes/notificacoes.service";
import { verificarPromocaoMesAnterior } from "@/modules/metas/metas.service";
import { escolherPainelAction } from "@/app/actions/shell";

/** Moldura comum dos 6 painéis: menu superior, busca, notificações e avatar. */
export async function AppShell({ perfil, children }: { perfil: Perfil; children: React.ReactNode }) {
  const ctx = await exigirContexto(perfil);
  const [session, naoLidas, empresa, alertaPromocao, usuarioOnline] = await Promise.all([
    auth(),
    contarNotificacoesNaoLidas(ctx),
    obterMarcaEmpresaSessao(ctx.usuarioId),
    verificarPromocaoMesAnterior(ctx),
    perfil === "CORRETOR"
      ? prisma.usuario.findUnique({ where: { id: ctx.usuarioId }, select: { onlineRoleta: true } })
      : Promise.resolve(null),
  ]);
  const perfisUsuario = session?.user.perfis ?? [perfil];
  const ehSuperAdmin = Boolean(session?.user.superAdmin);
  const perfis = perfisAcessiveis(perfisUsuario, ehSuperAdmin);
  const painel = PAINEIS[perfil];
  const modulosDesativadosBase = obterModulosDesativadosEfetivos(
    empresa?.modulosDesativados,
    empresa?.modulosDesativadosPorPerfil,
    perfil,
  );
  // Corretor só enxerga Consórcios se o perfil CONSORCIO estiver explicitamente habilitado para ele (ou se for Super-Admin)
  const corretorSemConsorcio =
    perfil === "CORRETOR" && !ehSuperAdmin && !perfisUsuario.includes("CONSORCIO");
  const modulosDesativados = corretorSemConsorcio
    ? Array.from(new Set([...modulosDesativadosBase, "consorcios"]))
    : modulosDesativadosBase;
  const off = new Set(modulosDesativados);

  const estiloMarca = estiloMarcaWhiteLabel(empresa?.corPrimaria);
  const itensMenu = menuDoPainel(perfil, modulosDesativados);

  return (
    <div className="flex min-h-screen flex-col bg-muted/30" style={estiloMarca}>
      <AplicadorCorMarca corPrimaria={empresa?.corPrimaria} />
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>
      <header className="no-print sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 w-full items-center gap-1.5 px-2.5 sm:gap-3 sm:px-4">
          <TopMenu itens={itensMenu} />
          <Link href={painel.rota} className="flex shrink-0 items-center gap-2" aria-label="Início">
            {empresa?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={empresa.logoUrl} alt={empresa.nome} className="h-7 max-w-24 object-contain sm:h-8 sm:max-w-32" />
            ) : (
              <>
                <Logo className="hidden sm:inline-flex" />
                <Logo compacto className="sm:hidden" />
              </>
            )}
          </Link>
          <SeletorPainel perfilAtual={perfil} perfisDisponiveis={perfis} ehAdmin={ehSuperAdmin} />
          <div data-tour="atalhos-topo" className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
            {perfil === "CORRETOR" && <BotaoOnlineRoleta inicial={usuarioOnline?.onlineRoleta ?? true} />}
            <BuscaGlobal perfil={perfil} />
            {!off.has("mensagens") &&
              (perfil === "GESTOR" ||
                perfil === "COORDENADOR" ||
                perfil === "IMOBILIARIA" ||
                perfil === "CORRETOR" ||
                perfil === "CORRESPONDENTE" ||
                perfil === "CONSORCIO") && (
                <Link
                  href={`${painel.rota}/mensagens`}
                  title="Central de Mensagens: converse direto com Correspondente, Gestor e Corretores"
                  aria-label="Central de Mensagens"
                  className="relative hidden size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex"
                >
                  <MessageSquare className="size-4" />
                </Link>
              )}
            {!off.has("calculadora") && (
              <div className="hidden md:inline-flex">
                <CalculadoraRapida />
              </div>
            )}
            <div className="hidden xl:inline-flex">
              <BotaoPrivacidade />
            </div>
            <TourSistema
              usuarioId={ctx.usuarioId}
              nomeUsuario={ctx.nome}
              perfil={perfil}
              modulosDesativados={modulosDesativados}
            />
            <div className="hidden xl:inline-flex">
              <AjudaContextual />
            </div>
            <div className="hidden md:inline-flex">
              <InstaladorPwa />
            </div>
            <div className="hidden md:inline-flex">
              <BotaoPushPwa />
            </div>
            <MenuFerramentasTopo>
              {!off.has("calculadora") && <CalculadoraRapida />}
              <BotaoPrivacidade />
              <AjudaContextual />
              <InstaladorPwa />
              <BotaoPushPwa />
            </MenuFerramentasTopo>
            <ChatErrosSistema perfil={perfil} empresaId={ctx.empresaId} usuarioId={ctx.usuarioId} />
            <NovidadesSistema />
            <SinoNotificacoes perfil={perfil} naoLidas={naoLidas} />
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
          <div className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-5">
            <span className="text-muted-foreground">
              Modo Super-Admin: <strong className="text-foreground">{painel.nome}</strong>
            </span>
            <div className="flex items-center gap-3">
              <Link href="/super-admin" className="font-medium text-muted-foreground hover:text-foreground hover:underline">
                Super-Admin
              </Link>
              <form action={escolherPainelAction.bind(null, "GESTOR")}>
                <button type="submit" className="font-medium text-primary hover:underline">
                  Painel Gestor →
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
      <RastreadorAcesso perfil={perfil} />
      <div className="flex min-w-0 flex-1">
        <SidebarNavegacao itens={itensMenu} />
        <main id="conteudo-principal" tabIndex={-1} className="w-full min-w-0 flex-1 overflow-x-hidden px-3 py-4 pb-24 focus:outline-none sm:px-5 sm:py-6 md:pb-6">
          {children}
        </main>
      </div>
      <BarraMobile perfil={perfil} modulosDesativados={modulosDesativados} />
      <ModalPromocaoFogos usuarioId={ctx.usuarioId} alerta={alertaPromocao} />
    </div>
  );
}
