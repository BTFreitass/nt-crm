import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { escopoReserva, type Contexto } from "@/lib/scope";
import { formatarData, formatarMoeda, formatarTelefone } from "@/lib/format";
import { estiloMarcaWhiteLabel } from "@/lib/cor-marca";
import { NOME_SERIE, resumoPorSerie } from "@/modules/reservas/condicao";
import { Logo } from "@/components/shared/Logo";
import { BotaoImprimir } from "@/components/shared/BotaoImprimir";
import { AceitePropostaOnline } from "@/components/proposta/AceitePropostaOnline";

export const metadata: Metadata = {
  title: "Proposta Comercial · NT CRM",
  robots: { index: false, follow: false },
};

export default async function PropostaComercialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

  const incluirProposta = {
    empresa: { select: { nome: true, logoUrl: true, corPrimaria: true } },
    // Etapa 8.5: não envia CPF, renda, telefone nem e-mail do cliente em página pública
    pessoa: { select: { nome: true } },
    situacao: { select: { cancela: true, finaliza: true } },
    corretor: { select: { nome: true, telefone: true, email: true, creci: true } },
    imobiliaria: { select: { nomeFantasia: true } },
    unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: true } } } } } },
    parcelas: { orderBy: [{ vencimento: "asc" as const }, { numero: "asc" as const }] },
  };

  // Proposta pública exige tokenPublico opaco; acesso por ID interno exige usuário autenticado dentro de escopoReserva (Etapa 8.5/8.6).
  let acessoPorToken = true;
  let r = await prisma.reserva.findUnique({
    where: { tokenPublico: id },
    include: incluirProposta,
  });

  if (!r && session?.user?.id && session.user.empresaId) {
    acessoPorToken = false;
    const perfilEfetivo = session.user.perfilAtivo ?? session.user.perfis?.[0] ?? "CORRETOR";
    const ctxSessao: Contexto = {
      usuarioId: session.user.id,
      empresaId: session.user.empresaId,
      perfil: perfilEfetivo,
      imobiliariaId: session.user.imobiliariaId ?? null,
      correspondenteId: session.user.correspondenteId ?? null,
      superAdmin: Boolean(session.user.superAdmin),
    };
    r = await prisma.reserva.findFirst({
      where: { AND: [escopoReserva(ctxSessao), { id }] },
      include: incluirProposta,
    });
  }

  if (!r) notFound();
  if (session?.user?.empresaId && session.user.empresaId !== r.empresaId) notFound();

  const agora = new Date();
  const expiradaOuInativa =
    Boolean(r.linkPublicoRevogadoEm) ||
    Boolean(r.distratadaEm) ||
    r.situacao.cancela ||
    (!r.ativa && !r.vendidaEm) ||
    (r.validadeAte < agora && !r.vendidaEm);

  // Acesso público via token bloqueia proposta revogada, cancelada, inativa ou vencida
  if (acessoPorToken && expiradaOuInativa) notFound();

  const emp = r.unidade.bloco.etapa.empreendimento;
  const aceiteAnterior = await prisma.historico.findFirst({
    where: { empresaId: r.empresaId, entidade: "Reserva", entidadeId: r.id, campo: "aceite_online" },
    orderBy: { criadoEm: "desc" },
    select: { depois: true, criadoEm: true },
  });
  const series = resumoPorSerie(
    r.parcelas.map((p) => ({ serie: p.serie, numero: p.numero, vencimento: p.vencimento, valor: Number(p.valor) })),
  );

  return (
    <div className="min-h-screen bg-muted/30 py-8 px-4" style={estiloMarcaWhiteLabel(r.empresa.corPrimaria)}>
      <div className="mx-auto max-w-3xl rounded-xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <p className="text-xs text-muted-foreground">Use Imprimir → Salvar como PDF para enviar ao cliente no WhatsApp.</p>
          <BotaoImprimir />
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
          <div>
            {r.empresa.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.empresa.logoUrl} alt={r.empresa.nome} className="h-10 max-w-44 object-contain" />
            ) : (
              <Logo />
            )}
            <p className="mt-2 text-sm font-medium">{r.empresa.nome}</p>
            {r.imobiliaria && <p className="text-xs text-muted-foreground">{r.imobiliaria.nomeFantasia}</p>}
          </div>
          <div className="text-right">
            <h1 className="text-xl font-bold uppercase tracking-wide text-primary">Proposta Comercial</h1>
            <p className="text-xs text-muted-foreground">Emitida em {formatarData(new Date())}</p>
            <p className="text-xs text-muted-foreground">Validade até {formatarData(r.validadeAte)}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="rounded-lg border p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cliente</h2>
            <p className="mt-1 font-semibold">{r.pessoa.nome}</p>
          </div>

          <div className="rounded-lg border p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Imóvel selecionado</h2>
            <p className="mt-1 font-semibold">{emp.nome}</p>
            <p className="text-sm text-muted-foreground">
              {r.unidade.bloco.nome} · Unidade {r.unidade.numero} ({r.unidade.tipologia})
            </p>
            <p className="text-xs text-muted-foreground">
              Área privativa: {Number(r.unidade.areaPrivativa).toLocaleString("pt-BR")} m² · {emp.cidade}/{emp.uf}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-lg border bg-primary/5 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">Valor total da proposta</span>
            <span className="text-2xl font-bold text-primary">{formatarMoeda(r.valorTotal)}</span>
          </div>
          {Number(r.valorTabela) > Number(r.valorTotal) && (
            <p className="mt-1 text-right text-xs text-muted-foreground">
              Valor de tabela: <span className="line-through">{formatarMoeda(r.valorTabela)}</span>
            </p>
          )}
        </div>

        <div className="mt-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Condição de pagamento</h2>
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Série</th>
                  <th className="px-4 py-2.5">Parcelas</th>
                  <th className="px-4 py-2.5">Valor unitário</th>
                  <th className="px-4 py-2.5">1º Vencimento</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {series.map((s) => (
                  <tr key={s.serie}>
                    <td className="px-4 py-2.5 font-medium">{NOME_SERIE[s.serie]}</td>
                    <td className="px-4 py-2.5">{s.quantidade}x</td>
                    <td className="px-4 py-2.5">{formatarMoeda(s.total / s.quantidade)}</td>
                    <td className="px-4 py-2.5">{formatarData(s.primeira)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatarMoeda(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <AceitePropostaOnline
          reservaId={r.tokenPublico ?? r.id}
          nomeSugerido={r.pessoa.nome}
          aceiteAnterior={
            aceiteAnterior
              ? { detalhes: aceiteAnterior.depois ?? "Aceita online", criadoEm: aceiteAnterior.criadoEm.toISOString() }
              : null
          }
        />

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-5 text-xs text-muted-foreground">
          <div>
            <p className="font-semibold text-foreground">{r.corretor.nome}</p>
            <p>
              {r.corretor.creci ? `CRECI ${r.corretor.creci} · ` : ""}
              {formatarTelefone(r.corretor.telefone)} · {r.corretor.email}
            </p>
          </div>
          <p>Proposta sujeita à disponibilidade da unidade e aprovação de crédito.</p>
        </div>
      </div>
    </div>
  );
}
