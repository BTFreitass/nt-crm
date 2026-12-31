import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Clock } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs } from "@/lib/datas";
import { formatarCpf, formatarData, formatarDataHora, formatarMoeda, formatarTelefone } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { fichaReserva } from "@/modules/reservas/reservas.service";
import { NOME_SERIE, percentualDesconto, resumoPorSerie } from "@/modules/reservas/condicao";
import { TIPOS_DOCUMENTO } from "@/modules/documentos/documentos.service";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SeletorSituacao } from "@/components/shared/SeletorSituacao";
import { PainelDocumentos } from "@/components/shared/PainelDocumentos";
import { BotaoImprimir } from "@/components/shared/BotaoImprimir";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Chat } from "@/components/shared/Chat";
import { mensagensParaChat } from "@/modules/mensagens/mensagens.service";
import { AcoesReserva } from "./AcoesReserva";
import { ContratosReserva } from "./ContratosReserva";
import { PosVenda } from "./PosVenda";
import { AcoesPosVenda } from "./AcoesPosVenda";

const TIPO_ASSOC = { CONJUGE: "Cônjuge", COMPOSITOR_RENDA: "Compositor de renda", COCOMPRADOR: "Co-comprador" };

export async function FichaReserva({ perfil, id }: { perfil: Perfil; id: string }) {
  const ctx = await exigirContexto(perfil);
  const f = await fichaReserva(ctx, id);
  if (!f) notFound();
  const { r } = f;
  const mensagens = await mensagensParaChat(ctx, "Reserva", r.id);
  const base = PAINEIS[perfil].rota;
  const agora = agoraMs();
  const emp = r.unidade.bloco.etapa.empreendimento;
  const horasRestantes = Math.round((r.validadeAte.getTime() - agora) / 3_600_000);
  const encerrada = !r.ativa;
  const parcelas = r.parcelas.map((p) => ({ ...p, valor: Number(p.valor) }));
  const desconto = percentualDesconto(Number(r.valorTabela), Number(r.valorTotal));

  return (
    <div className="grid gap-4">
      <div className="no-print flex items-center justify-between">
        <Link href={`${base}/reservas`} className="text-sm text-muted-foreground hover:underline">
          ← Reservas
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/proposta/${r.tokenPublico ?? r.id}`}
            target="_blank"
            className="inline-flex h-8 items-center rounded-md border bg-background px-3 text-xs font-medium hover:bg-accent"
          >
            Proposta comercial (PDF)
          </Link>
          <BotaoImprimir />
        </div>
      </div>

      {r.ativa && !r.aprovada && (
        <Alert variant={horasRestantes < 0 ? "destructive" : "default"} className="no-print">
          <Clock />
          <AlertDescription>
            {horasRestantes < 0 ? `Reserva vencida em ${formatarDataHora(r.validadeAte)}. Prorrogue ou cancele.` : `Reserva vence em ${horasRestantes} hora(s) (${formatarDataHora(r.validadeAte)}) se não for aprovada.`}
          </AlertDescription>
        </Alert>
      )}
      {r.distratadaEm && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertDescription>
            Venda distratada em {formatarData(r.distratadaEm)}: {r.motivoDistrato}. Devolvido {formatarMoeda(r.valorDevolvido)} · multa {formatarMoeda(r.multaDistrato)}.
          </AlertDescription>
        </Alert>
      )}
      {r.alteradaAposAprovacao && (
        <Alert variant="destructive" className="no-print">
          <AlertTriangle />
          <AlertDescription>Esta reserva foi modificada depois de aprovada. A aprovação foi revogada e o gestor precisa revisar.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Reserva · {emp.nome}</p>
              <h1 className="text-2xl font-semibold">
                Unidade {r.unidade.numero} · {r.unidade.bloco.nome}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge nome={r.situacao.nome} cor={r.situacao.cor} />
                {r.aprovada ? <Badge className="bg-green-600 text-white">✓ Aprovação do gestor</Badge> : r.ativa && <Badge variant="outline">Aguardando aprovação</Badge>}
                {r.contratoAssinado && <Badge variant="secondary">Contrato assinado</Badge>}
                <span className="font-semibold">{formatarMoeda(r.valorTotal)}</span>
                {desconto !== 0 && <span className="text-xs text-muted-foreground">({desconto > 0 ? `${desconto.toLocaleString("pt-BR")}% de desconto` : "acima da tabela"})</span>}
              </div>
            </div>
            <div className="no-print w-64">
              <SeletorSituacao perfil={perfil} entidade="Reserva" id={r.id} atual={r.situacaoId} situacoes={f.situacoes} bloqueado={encerrada} />
            </div>
          </div>
          <AcoesReserva
            perfil={perfil}
            id={r.id}
            ativa={r.ativa}
            aprovada={r.aprovada}
            contratoAssinado={r.contratoAssinado}
            podeAprovar={f.podeAprovar}
            valorTabela={Number(r.valorTabela)}
            descontoMaximo={Number(r.tabelaPreco?.descontoMaximo ?? 0)}
            valorTotal={Number(r.valorTotal)}
            series={resumoSeries(parcelas)}
          />
          <AcoesPosVenda perfil={perfil} id={r.id} vendida={r.situacao.finaliza && !r.distratadaEm} podeCeder={!r.distratadaEm && !r.situacao.cancela} />
        </CardContent>
      </Card>

      <Tabs defaultValue="informacoes">
        <TabsList className="no-print flex-wrap">
          <TabsTrigger value="informacoes">Informações</TabsTrigger>
          <TabsTrigger value="financeiro">Financeiro</TabsTrigger>
          <TabsTrigger value="contratos">Contratos ({r.contratos.length})</TabsTrigger>
          <TabsTrigger value="documentos">Documentos ({f.documentos.length})</TabsTrigger>
          <TabsTrigger value="mensagens">Mensagens ({mensagens.length})</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="informacoes">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2 empty:hidden">
              <PosVenda
                perfil={perfil}
                base={base}
                reservaId={r.id}
                vendida={r.situacao.finaliza && !r.distratadaEm}
                repasse={r.repasse ? { ...r.repasse, valorFinanciado: Number(r.repasse.valorFinanciado) } : null}
                comissoes={r.comissoes.map((c) => ({ ...c, valor: Number(c.valor) }))}
              />
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cliente</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1 text-sm">
                <p className="font-medium">{r.pessoa.nome}</p>
                <p>CPF {formatarCpf(r.pessoa.cpf)}</p>
                <p className="text-muted-foreground">
                  {formatarTelefone(r.pessoa.telefone)} {r.pessoa.email && `· ${r.pessoa.email}`}
                </p>
                <p className="text-muted-foreground">{[r.pessoa.endereco, r.pessoa.numero, r.pessoa.bairro, r.pessoa.cidade, r.pessoa.uf].filter(Boolean).join(", ") || "Endereço não informado"}</p>
                {r.lead && (
                  <Link href={`${base}/leads/${r.lead.id}`} className="text-primary hover:underline">
                    Abrir lead
                  </Link>
                )}
                {r.associados.length > 0 && (
                  <div className="mt-2 border-t pt-2">
                    <p className="text-xs text-muted-foreground">Associados</p>
                    {r.associados.map((a) => (
                      <p key={a.pessoaId}>
                        {a.pessoa.nome} · {TIPO_ASSOC[a.tipo]} {a.pessoa.cpf && `· CPF ${formatarCpf(a.pessoa.cpf)}`}
                      </p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Dados da reserva</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1 text-sm">
                <p>
                  <span className="text-muted-foreground">Unidade:</span> {r.unidade.numero} · {r.unidade.tipologia} · {Number(r.unidade.areaPrivativa).toLocaleString("pt-BR")} m²
                </p>
                <p>
                  <span className="text-muted-foreground">Empreendimento:</span> {emp.nome} · {r.unidade.bloco.etapa.nome} · entrega {formatarData(emp.previsaoEntrega)}
                </p>
                <p>
                  <span className="text-muted-foreground">Corretor:</span> {r.corretor.nome} {r.corretor.creci && `(CRECI ${r.corretor.creci})`} {r.imobiliaria && `· ${r.imobiliaria.nomeFantasia}`}
                </p>
                <p>
                  <span className="text-muted-foreground">Criada em:</span> {formatarDataHora(r.criadoEm)}
                </p>
                {r.preCadastro && (
                  <p>
                    <span className="text-muted-foreground">Pré-cadastro:</span>{" "}
                    <Link href={`${base}/pre-cadastros/${r.preCadastro.id}`} className="text-primary hover:underline">
                      {r.preCadastro.situacao.nome} · {r.preCadastro.banco ?? "banco"} · {formatarMoeda(r.preCadastro.valorFinanciamento)}
                    </Link>
                  </p>
                )}
                {r.motivoCancelamento && <p className="text-destructive">Motivo do cancelamento: {r.motivoCancelamento}</p>}
                {r.cessoes.length > 0 && (
                  <div className="mt-2 border-t pt-2">
                    <p className="text-xs text-muted-foreground">Cessões de direitos</p>
                    {r.cessoes.map((c) => (
                      <p key={c.id}>
                        {formatarData(c.criadoEm)}: {c.de.nome} → {c.para.nome}
                        {Number(c.taxa) > 0 && ` · taxa ${formatarMoeda(c.taxa)}`}
                      </p>
                    ))}
                  </div>
                )}
                {r.observacoes && <p className="text-muted-foreground">{r.observacoes}</p>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="financeiro">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Condição de pagamento {r.tabelaPreco && <span className="text-sm font-normal text-muted-foreground">· {r.tabelaPreco.nome} · {r.tabelaPreco.indexador ?? "sem indexador"}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-md bg-muted/60 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">Valor de tabela</p>
                  <p className="font-semibold">{formatarMoeda(r.valorTabela)}</p>
                </div>
                <div className="rounded-md bg-muted/60 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">Valor negociado</p>
                  <p className="font-semibold">{formatarMoeda(r.valorTotal)}</p>
                </div>
                <div className="rounded-md bg-muted/60 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">Data de entrega</p>
                  <p className="font-semibold">{formatarData(emp.previsaoEntrega)}</p>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-1 text-left">Série</th>
                    <th className="py-1 text-right">Parcelas</th>
                    <th className="py-1 text-right">Valor da parcela</th>
                    <th className="py-1 text-right">Total</th>
                    <th className="py-1 text-right">1º vencimento</th>
                  </tr>
                </thead>
                <tbody>
                  {resumoPorSerie(parcelas).map((s) => (
                    <tr key={s.serie} className="border-b last:border-0">
                      <td className="py-1">{NOME_SERIE[s.serie]}</td>
                      <td className="py-1 text-right">{s.quantidade}x</td>
                      <td className="py-1 text-right tabular-nums">{formatarMoeda(s.total / s.quantidade)}</td>
                      <td className="py-1 text-right tabular-nums">{formatarMoeda(s.total)}</td>
                      <td className="py-1 text-right">{formatarData(s.primeira)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <details>
                <summary className="cursor-pointer text-sm text-primary">Ver todas as {parcelas.length} parcelas</summary>
                <table className="mt-2 w-full text-xs">
                  <tbody>
                    {parcelas.map((p) => (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-0.5">
                          {NOME_SERIE[p.serie]} {p.numero}
                        </td>
                        <td className="py-0.5">{formatarData(p.vencimento)}</td>
                        <td className="py-0.5 text-right tabular-nums">{formatarMoeda(p.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contratos">
          <ContratosReserva perfil={perfil} reservaId={r.id} empreendimentoId={emp.id} contratos={r.contratos.map((c) => ({ id: c.id, titulo: c.titulo, status: c.status, criadoEm: c.criadoEm.toISOString() }))} base={base} />
        </TabsContent>

        <TabsContent value="documentos">
          <Card>
            <CardContent>
              <PainelDocumentos
                perfil={perfil}
                entidade="Reserva"
                entidadeId={r.id}
                tipos={TIPOS_DOCUMENTO}
                checklist={f.checklist}
                podeAvaliar={f.podeAvaliar}
                usuarioId={ctx.usuarioId}
                documentos={f.documentos.map((d) => ({
                  id: d.id,
                  tipo: d.tipo,
                  nomeArquivo: d.nomeArquivo,
                  status: d.status,
                  motivoRecusa: d.motivoRecusa,
                  enviadoPor: d.enviadoPor.nome,
                  enviadoPorId: d.enviadoPorId,
                  criadoEm: d.criadoEm.toISOString(),
                  tamanho: d.tamanho,
                }))}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mensagens">
          <Card>
            <CardContent>
              <Chat perfil={perfil} entidade="Reserva" id={r.id} usuarioId={ctx.usuarioId} iniciais={mensagens} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="historico">
          <Card>
            <CardContent>
              <ul className="grid gap-2 text-sm">
                {f.historico.map((h) => (
                  <li key={h.id} className="flex flex-wrap gap-x-2 border-b pb-2 last:border-0">
                    <span className="text-muted-foreground">{formatarDataHora(h.criadoEm)}</span>
                    <span className="font-medium">{h.usuario?.nome ?? "Sistema"}</span>
                    <span>
                      {h.campo}
                      {h.antes !== null && <span className="text-muted-foreground line-through"> {h.antes}</span>}
                      {h.depois !== null && <> → {h.depois}</>}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Reconstrói as séries atuais (para editar a condição) a partir das parcelas gravadas. */
function resumoSeries(parcelas: { serie: keyof typeof NOME_SERIE; numero: number; vencimento: Date; valor: number }[]) {
  const total = parcelas.reduce((a, p) => a + p.valor, 0) || 1;
  const porSerie = new Map<string, typeof parcelas>();
  for (const p of parcelas) porSerie.set(p.serie, [...(porSerie.get(p.serie) ?? []), p]);
  const base = parcelas.length ? Math.min(...parcelas.map((p) => p.vencimento.getTime())) : Date.now();
  const meses = (d: Date) => Math.round((d.getTime() - base) / (30.44 * 86_400_000));
  return [...porSerie.entries()].map(([tipo, ps]) => ({
    tipo: tipo as keyof typeof NOME_SERIE,
    percentual: String(Math.round((ps.reduce((a, p) => a + p.valor, 0) / total) * 100000) / 1000).replace(".", ","),
    parcelas: String(ps.length),
    inicioMeses: String(meses(ps[0].vencimento)),
    intervaloMeses: String(ps.length > 1 ? Math.max(1, meses(ps[1].vencimento) - meses(ps[0].vencimento)) : 1),
  }));
}
