import Link from "next/link";
import { notFound } from "next/navigation";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { formatarCpf, formatarData, formatarDataHora, formatarMoeda, formatarTelefone } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { fichaRepasse } from "@/modules/repasses/repasses.service";
import { mensagensParaChat } from "@/modules/mensagens/mensagens.service";
import { TIPOS_DOCUMENTO } from "@/modules/documentos/documentos.service";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SeletorSituacao } from "@/components/shared/SeletorSituacao";
import { PainelDocumentos } from "@/components/shared/PainelDocumentos";
import { Chat } from "@/components/shared/Chat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormRepasse } from "./FormRepasse";

const n = (v: unknown) => (v === null || v === undefined ? "" : String(Number(v)).replace(".", ","));
const d = (v: Date | null) => (v ? v.toISOString().slice(0, 10) : "");

export async function FichaRepasse({ perfil, id }: { perfil: Perfil; id: string }) {
  const ctx = await exigirContexto(perfil);
  const f = await fichaRepasse(ctx, id);
  if (!f) notFound();
  const { rp } = f;
  const r = rp.reserva;
  const base = PAINEIS[perfil].rota;
  const mensagens = await mensagensParaChat(ctx, "Repasse", rp.id);
  const encerrado = rp.situacao.finaliza || rp.situacao.cancela;
  const marcos: [string, Date | null][] = [
    ["Assinatura", rp.dataAssinatura],
    ["Registro", rp.dataRegistro],
    ["Previsão de liberação", rp.previsaoLiberacao],
    ["Liberação", rp.dataLiberacao],
  ];

  return (
    <div className="grid gap-4">
      <Link href={`${base}/repasses`} className="text-sm text-muted-foreground hover:underline">
        ← Repasses
      </Link>
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Repasse · {r.unidade.bloco.etapa.empreendimento.nome}</p>
              <h1 className="text-2xl font-semibold">{r.pessoa.nome}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge nome={rp.situacao.nome} cor={rp.situacao.cor} />
                <span className="font-semibold">{formatarMoeda(rp.valorFinanciado)} financiados</span>
                <span className="text-muted-foreground">· {rp.banco ?? "banco não definido"}</span>
              </div>
            </div>
            <div className="w-64">
              <SeletorSituacao perfil={perfil} entidade="Repasse" id={rp.id} atual={rp.situacaoId} situacoes={f.situacoes} bloqueado={encerrado} />
            </div>
          </div>
          <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Cliente</p>
              <p>CPF {formatarCpf(r.pessoa.cpf)}</p>
              <p className="text-muted-foreground">{formatarTelefone(r.pessoa.telefone)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Unidade</p>
              <p>
                {r.unidade.bloco.nome} · {r.unidade.numero}
              </p>
              {perfil !== "CORRESPONDENTE" && (
                <Link href={`${base}/reservas/${r.id}`} className="text-xs text-primary hover:underline">
                  Abrir reserva
                </Link>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Correspondente</p>
              <p>{rp.correspondente?.razaoSocial ?? "—"}</p>
              {rp.numeroContrato && <p className="text-muted-foreground">Contrato {rp.numeroContrato}</p>}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Corretor</p>
              <p>{r.corretor.nome}</p>
            </div>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Marcos do repasse">
            {marcos.map(([rot, data]) => (
              <li key={rot} className={`rounded-md border p-2 text-sm ${data ? "border-green-600/40 bg-green-600/5" : ""}`}>
                <p className="text-xs text-muted-foreground">{rot}</p>
                <p className="font-medium">{formatarData(data)}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Tabs defaultValue="dados">
        <TabsList className="flex-wrap">
          <TabsTrigger value="dados">Dados do financiamento</TabsTrigger>
          <TabsTrigger value="documentos">Documentos ({f.documentos.length})</TabsTrigger>
          <TabsTrigger value="mensagens">Mensagens ({mensagens.length})</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="dados">
          <FormRepasse
            perfil={perfil}
            id={rp.id}
            podeEditar={f.podeEditar && !encerrado}
            correspondentes={perfil === "GESTOR" ? f.correspondentes : []}
            dados={{
              correspondenteId: rp.correspondenteId ?? "",
              banco: rp.banco ?? "",
              numeroContrato: rp.numeroContrato ?? "",
              valorFinanciado: n(rp.valorFinanciado),
              valorSubsidio: n(rp.valorSubsidio),
              valorFgts: n(rp.valorFgts),
              valorAvaliacao: n(rp.valorAvaliacao),
              dataAssinatura: d(rp.dataAssinatura),
              dataRegistro: d(rp.dataRegistro),
              previsaoLiberacao: d(rp.previsaoLiberacao),
              dataLiberacao: d(rp.dataLiberacao),
              observacoes: rp.observacoes ?? "",
            }}
          />
          {r.preCadastro && (
            <p className="mt-3 text-sm text-muted-foreground">
              Pré-cadastro aprovado:{" "}
              <Link href={`${base}/pre-cadastros/${r.preCadastro.id}`} className="text-primary hover:underline">
                {r.preCadastro.banco ?? "banco"} · {formatarMoeda(r.preCadastro.valorFinanciamento)} · {r.preCadastro.prazoMeses ?? "—"} meses
              </Link>
            </p>
          )}
        </TabsContent>
        <TabsContent value="documentos">
          <Card>
            <CardContent>
              <PainelDocumentos
                perfil={perfil}
                entidade="Repasse"
                entidadeId={rp.id}
                tipos={TIPOS_DOCUMENTO}
                checklist={f.checklist}
                podeAvaliar={f.podeAvaliar}
                usuarioId={ctx.usuarioId}
                documentos={f.documentos.map((x) => ({
                  id: x.id,
                  tipo: x.tipo,
                  nomeArquivo: x.nomeArquivo,
                  status: x.status,
                  motivoRecusa: x.motivoRecusa,
                  enviadoPor: x.enviadoPor.nome,
                  enviadoPorId: x.enviadoPorId,
                  criadoEm: x.criadoEm.toISOString(),
                  tamanho: x.tamanho,
                }))}
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="mensagens">
          <Card>
            <CardContent>
              <Chat perfil={perfil} entidade="Repasse" id={rp.id} usuarioId={ctx.usuarioId} iniciais={mensagens} />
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
