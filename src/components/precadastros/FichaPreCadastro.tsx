import Link from "next/link";
import { notFound } from "next/navigation";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { formatarCnpj, formatarCpf, formatarData, formatarDataHora, formatarDataIsoInput, formatarDataSemHora, formatarMoeda, formatarNumeroInput, formatarTelefone } from "@/lib/format";
import { agoraMs } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import { fichaPreCadastro } from "@/modules/precadastros/precadastros.service";
import { TIPOS_DOCUMENTO } from "@/modules/documentos/documentos.service";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SeletorSituacao } from "@/components/shared/SeletorSituacao";
import { PainelDocumentos } from "@/components/shared/PainelDocumentos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Chat } from "@/components/shared/Chat";
import { mensagensParaChat } from "@/modules/mensagens/mensagens.service";
import { FormsPreCadastro } from "./FormsPreCadastro";
import { BotaoLinkDocumentos } from "./BotaoLinkDocumentos";
import { BotaoCopiarFichaCliente } from "./BotaoCopiarFichaCliente";
import { BotaoCobrarPendenciasWhatsApp } from "./BotaoCobrarPendenciasWhatsApp";
import { BotaoTransferirCorretor } from "./BotaoTransferirCorretor";
import { AcoesExtrasPasta } from "./AcoesExtrasPasta";
import { SeletorEtiquetas } from "@/components/shared/SeletorEtiquetas";
import { ObservacoesDocumentacaoCard } from "./ObservacoesDocumentacaoCard";
import { SimuladorMcmvCard } from "@/components/financiamento/SimuladorMcmvCard";
import { FormDadosClientePreCadastro } from "./FormDadosClientePreCadastro";
import { ComprovanteAprovacao } from "./ComprovanteAprovacao";
import { TIPO_COMPROVANTE_APROVACAO, TIPO_COMPROVANTE_CONDICIONADO, TIPO_COMPROVANTE_RESTRICAO } from "@/modules/documentos/catalogo-pf-pj";
import { normalizarDependentesBanco } from "@/modules/leads/leads.schema";
import { obterDataAprovacaoPreCadastro } from "@/modules/precadastros/validade-aprovacao";
import { ehEtapaBloqueadaParaCorretor, ehEtapaQv } from "@/modules/workflow/bloqueio-corretor";

const n = (v: unknown) => (v === null || v === undefined ? "" : String(Number(v)).replace(".", ","));
const moeda = (v: unknown) => formatarNumeroInput(v as number | string | null | undefined);

export async function FichaPreCadastro({ perfil, id }: { perfil: Perfil; id: string }) {
  const ctx = await exigirContexto(perfil);
  const f = await fichaPreCadastro(ctx, id);
  if (!f) notFound();
  const { pc } = f;
  const mensagens = await mensagensParaChat(ctx, "PreCadastro", pc.id);
  const base = PAINEIS[perfil].rota;
  const nomeSitNorm = pc.situacao.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const bloqueadoCorretor =
    perfil === "CORRETOR" &&
    !ctx.superAdmin &&
    ehEtapaBloqueadaParaCorretor(pc.situacao, { incluirFinalizaCancela: true });
  const encerrado = ((pc.situacao.finaliza || pc.situacao.cancela) && perfil !== "CORRESPONDENTE") || bloqueadoCorretor;
  const ehCondicionado = pc.situacao.nome.toLowerCase().includes("condicion");
  const ehRestricao = pc.situacao.cancela || nomeSitNorm.includes("restri") || nomeSitNorm.includes("reprov");
  const permiteAnexoNestaEtapa = Boolean(pc.situacao.permiteAnexoEtapa) || ehEtapaQv(pc.situacao.nome);
  const comprovantesEtapa = f.documentos
    .filter((d) => {
      const nDoc = d.tipo
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return nDoc === `documento ${nomeSitNorm}` || (ehEtapaQv(pc.situacao.nome) && ehEtapaQv(d.tipo));
    })
    .map((d) => ({
      id: d.id,
      nomeArquivo: d.nomeArquivo,
      enviadoPor: d.enviadoPor.nome,
      criadoEm: d.criadoEm.toISOString(),
    }));
  const comprovantesAprovacao = f.documentos
    .filter((d) => d.tipo === TIPO_COMPROVANTE_APROVACAO || d.tipo.toLowerCase().includes("aprova"))
    .map((d) => ({
      id: d.id,
      nomeArquivo: d.nomeArquivo,
      enviadoPor: d.enviadoPor.nome,
      criadoEm: d.criadoEm.toISOString(),
    }));
  const comprovantesCondicionado = f.documentos
    .filter((d) => d.tipo === TIPO_COMPROVANTE_CONDICIONADO || d.tipo.toLowerCase().includes("condicion"))
    .map((d) => ({
      id: d.id,
      nomeArquivo: d.nomeArquivo,
      enviadoPor: d.enviadoPor.nome,
      criadoEm: d.criadoEm.toISOString(),
    }));
  const comprovantesRestricao = f.documentos
    .filter((d) => {
      const nDoc = d.tipo
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return d.tipo === TIPO_COMPROVANTE_RESTRICAO || nDoc.includes("restri") || nDoc.includes("reprov");
    })
    .map((d) => ({
      id: d.id,
      nomeArquivo: d.nomeArquivo,
      enviadoPor: d.enviadoPor.nome,
      criadoEm: d.criadoEm.toISOString(),
    }));

  return (
    <div className="grid min-w-0 gap-4">
      <Link href={`${base}/pre-cadastros/kanban`} className="w-fit text-sm text-muted-foreground hover:underline">
        ← Voltar para o Kanban
      </Link>
      <Card className="min-w-0 overflow-hidden">
        <CardContent className="grid min-w-0 gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Pré-cadastro · análise de crédito</p>
              <h1 className="text-2xl font-semibold">{pc.pessoa.nome}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge nome={pc.situacao.nome} cor={pc.situacao.cor} />
                <span className="text-muted-foreground">desde {formatarData(pc.criadoEm)}</span>
              </div>
              <div className="mt-2">
                <SeletorEtiquetas perfil={perfil} entidade="PreCadastro" id={pc.id} iniciais={pc.etiquetas ?? []} bloqueado={bloqueadoCorretor} />
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="w-64">
                <SeletorSituacao perfil={perfil} entidade="PreCadastro" id={pc.id} atual={pc.situacaoId} situacoes={f.situacoes} bloqueado={encerrado} />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {f.podeTransferirCorretor && (
                  <BotaoTransferirCorretor
                    perfil={perfil}
                    preCadastroId={pc.id}
                    clienteNome={pc.pessoa.nome}
                    corretorAtualId={pc.corretorId}
                    corretorAtualNome={pc.corretor.nome}
                    corretores={f.corretoresTransferencia}
                  />
                )}
                <BotaoCopiarFichaCliente
                  dados={{
                    tipoPessoa: pc.pessoa.tipoPessoa,
                    nome: pc.pessoa.nome,
                    razaoSocial: pc.pessoa.razaoSocial,
                    cpf: pc.pessoa.cpf,
                    cnpj: pc.pessoa.cnpj,
                    rg: pc.pessoa.rg,
                    orgaoEmissor: pc.pessoa.orgaoEmissor,
                    nascimento: formatarDataIsoInput(pc.pessoa.nascimento) || null,
                    estadoCivil: pc.pessoa.estadoCivil,
                    nacionalidade: pc.pessoa.nacionalidade,
                    naturalidade: pc.pessoa.naturalidade,
                    nomeMae: pc.pessoa.nomeMae,
                    nomeConjuge: pc.pessoa.nomeConjuge,
                    cpfConjuge: pc.pessoa.cpfConjuge,
                    regimeTrabalho: pc.pessoa.regimeTrabalho,
                    profissao: pc.pessoa.profissao,
                    ocupacao: pc.pessoa.ocupacao,
                    empresaTrabalho: pc.pessoa.empresaTrabalho,
                    dataAdmissao: formatarDataIsoInput(pc.pessoa.dataAdmissao) || null,
                    tem3AnosCarteira: pc.pessoa.tem3AnosCarteira,
                    possuiDependentes: pc.pessoa.possuiDependentes,
                    dependentes: normalizarDependentesBanco(pc.pessoa.dependentes),
                    rendaFamiliar: pc.pessoa.rendaFamiliar ? Number(pc.pessoa.rendaFamiliar) : null,
                    rendaComprovada: Number(pc.rendaComprovada),
                    telefone: pc.pessoa.telefone,
                    email: pc.pessoa.email,
                    cep: pc.pessoa.cep,
                    endereco: pc.pessoa.endereco,
                    numero: pc.pessoa.numero,
                    complemento: pc.pessoa.complemento,
                    bairro: pc.pessoa.bairro,
                    cidade: pc.pessoa.cidade,
                    uf: pc.pessoa.uf,
                    observacoes: pc.pessoa.observacoes,
                    empreendimento: pc.empreendimento.nome,
                    corretor: pc.corretor.nome,
                  }}
                />
                {!encerrado && <BotaoLinkDocumentos perfil={perfil} preCadastroId={pc.id} />}
                {!encerrado && (
                  <BotaoCobrarPendenciasWhatsApp
                    perfil={perfil}
                    preCadastroId={pc.id}
                    clienteNome={pc.pessoa.nome}
                    telefone={pc.pessoa.telefone}
                    faltando={f.checklist.filter((c) => c.status === "FALTA").map((c) => c.tipo)}
                    recusados={f.documentos
                      .filter((d) => d.status === "RECUSADO")
                      .map((d) => ({ tipo: d.tipo, motivo: d.motivoRecusa }))}
                    observacoesDocumentacao={pc.observacoesDocumentacao}
                  />
                )}
              </div>
              <AcoesExtrasPasta
                perfil={perfil}
                preCadastroId={pc.id}
                clienteNome={pc.pessoa.nome}
                telefone={pc.pessoa.telefone}
                documentos={f.documentos.map((d) => ({
                  id: d.id,
                  tipo: d.tipo,
                  nomeArquivo: d.nomeArquivo,
                  mimeType: d.mimeType,
                }))}
              />
            </div>
          </div>
          <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Cliente ({pc.pessoa.tipoPessoa === "PJ" ? "PJ" : "PF"})</p>
              <p>{pc.pessoa.cpf ? `CPF ${formatarCpf(pc.pessoa.cpf)}` : pc.pessoa.cnpj ? `CNPJ ${formatarCnpj(pc.pessoa.cnpj)}` : "Documento não informado"}</p>
              <p className="text-muted-foreground">{formatarTelefone(pc.pessoa.telefone)}{pc.pessoa.email ? ` · ${pc.pessoa.email}` : ""}</p>
              {(pc.pessoa.profissao || pc.pessoa.ocupacao) && (
                <p className="text-xs text-muted-foreground">
                  {pc.pessoa.regimeTrabalho ? `${pc.pessoa.regimeTrabalho} · ` : ""}
                  {pc.pessoa.profissao ?? ""}
                  {pc.pessoa.ocupacao ? ` (${pc.pessoa.ocupacao})` : ""}
                  {pc.pessoa.dataAdmissao ? ` · adm. ${formatarDataSemHora(pc.pessoa.dataAdmissao)}` : ""}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Empreendimento</p>
              <p>{pc.empreendimento.nome}</p>
              {pc.lead && perfil !== "CORRESPONDENTE" && (
                <Link href={`${base}/leads/${pc.lead.id}`} className="text-xs text-primary hover:underline">
                  Abrir lead
                </Link>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Corretor</p>
              <p>{pc.corretor.nome}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Correspondente / banco</p>
              <p>{pc.correspondente?.razaoSocial ?? "—"}</p>
              <p className="text-muted-foreground">{pc.banco ?? "banco não definido"}</p>
            </div>
          </div>
          {(pc.valorFinanciamento || pc.parecer) && (
            <div className="grid gap-2 rounded-md bg-muted/60 p-3 text-sm sm:grid-cols-4">
              <p>
                <span className="block text-xs text-muted-foreground">Financiamento</span>
                {formatarMoeda(pc.valorFinanciamento)}
              </p>
              <p>
                <span className="block text-xs text-muted-foreground">Avaliação</span>
                {formatarMoeda(pc.valorAvaliacao)}
              </p>
              <p>
                <span className="block text-xs text-muted-foreground">Prazo / taxa</span>
                {pc.prazoMeses ? `${pc.prazoMeses} meses` : "—"} {pc.taxaJuros ? `· ${Number(pc.taxaJuros).toLocaleString("pt-BR")}% a.a.` : ""}
              </p>
              <p className="sm:col-span-4">
                <span className="block text-xs text-muted-foreground">Parecer</span>
                {pc.parecer ?? "—"}
              </p>
            </div>
          )}
          {bloqueadoCorretor && (
            <div className="rounded-md border border-muted-foreground/30 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Pasta em <strong className="text-foreground">{pc.situacao.nome}</strong> — bloqueada para alterações pelo Corretor. Somente Correspondente, Gestor ou Super-Admin podem movimentar ou editar esta pasta.
            </div>
          )}
          {pc.observacoesDocumentacao && (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Observações / Pendências da Documentação
              </p>
              <p className="mt-1 whitespace-pre-wrap text-foreground">{pc.observacoesDocumentacao}</p>
            </div>
          )}
          {pc.situacao.finaliza && (() => {
            // 7.1: Data real em que entrou na etapa aprovada (via Historico), nunca atualizadoEm.
            const baseAprov = obterDataAprovacaoPreCadastro(f.historico, pc.situacao.nome);
            if (!baseAprov) {
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-muted-foreground/30 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    <strong>Validade da Aprovação Caixa:</strong> data não confirmada no histórico.
                  </span>
                </div>
              );
            }
            const diasAprovado = Math.max(0, Math.floor((agoraMs() - baseAprov.getTime()) / 86_400_000));
            const restam90 = 90 - diasAprovado;
            const restam180 = 180 - diasAprovado;
            const critico = restam90 <= 15;
            return (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                  restam90 <= 0
                    ? "border-destructive/50 bg-destructive/10 text-destructive"
                    : critico
                      ? "border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                      : "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                }`}
              >
                <span>
                  <strong>Validade da Aprovação Caixa:</strong> aprovado há <strong>{diasAprovado} dia(s)</strong> (ref. {formatarData(baseAprov)}).
                </span>
                <span className="font-semibold">
                  {restam90 <= 0
                    ? `Prazo de 90 dias vencido (${restam180 > 0 ? `restam ${restam180}d para 180d` : "prazo de 180d vencido — reavaliar"})`
                    : `Restam ${restam90}d (prazo 90d) · ${restam180}d (prazo 180d)`}
                </span>
              </div>
            );
          })()}
          {(pc.situacao.finaliza || comprovantesAprovacao.length > 0) && (
            <ComprovanteAprovacao
              modo="aprovado"
              perfil={perfil}
              preCadastroId={pc.id}
              podeAnexar={f.podeParecer}
              comprovantes={comprovantesAprovacao}
            />
          )}
          {(ehCondicionado || comprovantesCondicionado.length > 0) && (
            <ComprovanteAprovacao
              modo="condicionado"
              perfil={perfil}
              preCadastroId={pc.id}
              podeAnexar={f.podeParecer}
              comprovantes={comprovantesCondicionado}
            />
          )}
          {(ehRestricao || comprovantesRestricao.length > 0) && (
            <ComprovanteAprovacao
              modo="restricao"
              perfil={perfil}
              preCadastroId={pc.id}
              podeAnexar={f.podeParecer}
              comprovantes={comprovantesRestricao}
            />
          )}
          {(permiteAnexoNestaEtapa || comprovantesEtapa.length > 0) && (
            <ComprovanteAprovacao
              modo="etapa"
              nomeEtapa={pc.situacao.nome}
              perfil={perfil}
              preCadastroId={pc.id}
              podeAnexar={!bloqueadoCorretor}
              comprovantes={comprovantesEtapa}
            />
          )}
          {pc.reservas.length > 0 && (
            <p className="text-sm">
              Reservas vinculadas:{" "}
              {pc.reservas.map((r) => (
                <Link key={r.id} href={`${base}/reservas/${r.id}`} className="mr-2 text-primary hover:underline">
                  unidade {r.unidade.numero} ({r.situacao.nome})
                </Link>
              ))}
            </p>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue={perfil === "CORRESPONDENTE" ? "documentos" : "dados"} className="min-w-0">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="dados">Dados financeiros</TabsTrigger>
          <TabsTrigger value="documentos">Documentos & Dados do cliente ({f.documentos.length})</TabsTrigger>
          <TabsTrigger value="simulador">Simulador Caixa</TabsTrigger>
          <TabsTrigger value="mensagens">Mensagens ({mensagens.length})</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="dados" forceMount className="data-[state=inactive]:hidden">
          <FormsPreCadastro
            perfil={perfil}
            id={pc.id}
            correspondentes={f.correspondentes}
            podeParecer={f.podeParecer}
            dados={{
              correspondenteId: pc.correspondenteId ?? "",
              rendaComprovada: moeda(pc.rendaComprovada),
              fgts: moeda(pc.fgts),
              entradaDisponivel: moeda(pc.entradaDisponivel),
              banco: pc.banco ?? "",
              observacoes: pc.observacoes ?? "",
            }}
            parecer={{
              valorAvaliacao: moeda(pc.valorAvaliacao),
              valorFinanciamento: moeda(pc.valorFinanciamento),
              subsidio: moeda(pc.subsidio),
              prazoMeses: pc.prazoMeses ? String(pc.prazoMeses) : "",
              taxaJuros: n(pc.taxaJuros),
              parecer: pc.parecer ?? "",
            }}
          />
        </TabsContent>
        <TabsContent value="simulador">
          <SimuladorMcmvCard
            perfil={perfil}
            leadId={pc.leadId}
            preCadastroId={pc.id}
            clienteNome={pc.pessoa.nome}
            clienteTelefone={pc.pessoa.telefone}
            empreendimentoNome={pc.empreendimento?.nome ?? null}
            valorImovelInicial={pc.valorAvaliacao ? Number(pc.valorAvaliacao) : null}
            rendaInicial={pc.rendaComprovada ? Number(pc.rendaComprovada) : pc.pessoa.rendaFamiliar ? Number(pc.pessoa.rendaFamiliar) : null}
            entradaInicial={pc.entradaDisponivel ? Number(pc.entradaDisponivel) : null}
            fgtsInicial={pc.fgts ? Number(pc.fgts) : null}
            cotistaFgtsInicial={pc.pessoa.tem3AnosCarteira === "Sim"}
          />
        </TabsContent>
        <TabsContent value="documentos" forceMount className="grid gap-4 data-[state=inactive]:hidden">
          <FormDadosClientePreCadastro
            perfil={perfil}
            preCadastroId={pc.id}
            inicial={{
              tipoPessoa: pc.pessoa.tipoPessoa === "PJ" ? "PJ" : "PF",
              nome: pc.pessoa.nome,
              razaoSocial: pc.pessoa.razaoSocial ?? "",
              telefone: pc.pessoa.telefone ?? "",
              email: pc.pessoa.email ?? "",
              cpf: pc.pessoa.cpf ?? "",
              cnpj: pc.pessoa.cnpj ?? "",
              rg: pc.pessoa.rg ?? "",
              orgaoEmissor: pc.pessoa.orgaoEmissor ?? "",
              nacionalidade: pc.pessoa.nacionalidade ?? "",
              naturalidade: pc.pessoa.naturalidade ?? "",
              nomeMae: pc.pessoa.nomeMae ?? "",
              nomeConjuge: pc.pessoa.nomeConjuge ?? "",
              cpfConjuge: pc.pessoa.cpfConjuge ?? "",
              rendaFamiliar: moeda(pc.pessoa.rendaFamiliar),
              estadoCivil: pc.pessoa.estadoCivil ?? "",
              regimeTrabalho: pc.pessoa.regimeTrabalho ?? "",
              profissao: pc.pessoa.profissao ?? "",
              ocupacao: pc.pessoa.ocupacao ?? "",
              empresaTrabalho: pc.pessoa.empresaTrabalho ?? "",
              dataAdmissao: formatarDataIsoInput(pc.pessoa.dataAdmissao),
              tem3AnosCarteira: pc.pessoa.tem3AnosCarteira ?? "",
              possuiDependentes: pc.pessoa.possuiDependentes ?? "",
              dependentes: normalizarDependentesBanco(pc.pessoa.dependentes),
              nascimento: formatarDataIsoInput(pc.pessoa.nascimento),
              cep: pc.pessoa.cep ?? "",
              endereco: pc.pessoa.endereco ?? "",
              numero: pc.pessoa.numero ?? "",
              complemento: pc.pessoa.complemento ?? "",
              bairro: pc.pessoa.bairro ?? "",
              cidade: pc.pessoa.cidade ?? "",
              uf: pc.pessoa.uf ?? "",
              observacoes: pc.pessoa.observacoes ?? "",
            }}
          />
          <ObservacoesDocumentacaoCard
            perfil={perfil}
            preCadastroId={pc.id}
            situacaoNome={pc.situacao.nome}
            inicial={pc.observacoesDocumentacao ?? ""}
          />
          <Card>
            <CardContent>
              <PainelDocumentos
                perfil={perfil}
                entidade="PreCadastro"
                entidadeId={pc.id}
                tipos={TIPOS_DOCUMENTO}
                checklist={f.checklist}
                podeAvaliar={f.podeAvaliar}
                usuarioId={ctx.usuarioId}
                categoriaInicial={pc.pessoa.tipoPessoa === "PJ" ? "PJ" : "PF"}
                documentos={f.documentos.map((d) => ({
                  id: d.id,
                  tipo: d.tipo,
                  categoriaPessoa: d.categoriaPessoa,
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
              <Chat perfil={perfil} entidade="PreCadastro" id={pc.id} usuarioId={ctx.usuarioId} iniciais={mensagens} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="historico">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Histórico</CardTitle>
            </CardHeader>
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
