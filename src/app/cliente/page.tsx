import type { Metadata } from "next";
import Link from "next/link";
import { Building2, FileText, Wrench } from "lucide-react";
import { exigirContexto } from "@/lib/auth";
import { resumoPortalCliente } from "@/modules/posvenda/portal.service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FormPesquisaCliente } from "@/components/cliente/AcoesCliente";

export const metadata: Metadata = { title: "Portal do Cliente" };

export default async function PortalClientePage() {
  const ctx = await exigirContexto("CLIENTE");
  const dados = await resumoPortalCliente(ctx);

  if (!dados.vinculado) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Bem-vindo ao Portal do Cliente</CardTitle>
          <CardDescription>Seu usuário ainda não está vinculado a um cadastro de comprador. Fale com o atendimento.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const chamadosAbertos = dados.chamados.filter((c) => c.status !== "CONCLUIDO" && c.status !== "CANCELADO");

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Olá, {ctx.nome.split(" ")[0]}!</h1>
        <p className="text-sm text-muted-foreground">Acompanhe sua unidade, documentos e chamados de pós-venda.</p>
      </div>

      {/* Cards de resumo (Etapa 7.13: sem promessas de boletos ou cronograma de obra) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Building2 className="size-4" /> Minhas unidades
            </CardDescription>
            <CardTitle className="text-2xl">{dados.reservas.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm" variant="link" className="px-0">
              <Link href="/cliente/unidades">Ver detalhes →</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <FileText className="size-4" /> Documentos da compra
            </CardDescription>
            <CardTitle className="text-2xl">{dados.documentos.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-xs text-muted-foreground">Disponíveis para download abaixo</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wrench className="size-4" /> Chamados ativos
            </CardDescription>
            <CardTitle className="text-2xl">{chamadosAbertos.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm" variant="link" className="px-0">
              <Link href="/cliente/chamados">Assistência técnica →</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Pesquisas pendentes */}
      {dados.pesquisasPendentes.length > 0 && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="text-base">Sua opinião é muito importante</CardTitle>
            <CardDescription>De 0 a 10, quanto você recomendaria nossa empresa para um amigo?</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {dados.pesquisasPendentes.map((p) => (
              <FormPesquisaCliente key={p.id} pesquisaId={p.id} etapa={p.etapa} />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Documentos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4" /> Documentos da sua compra
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {dados.documentos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum documento anexado ainda.</p>
          ) : (
            dados.documentos.slice(0, 6).map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                <span className="truncate">{d.nomeArquivo}</span>
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/documentos/${d.id}`} target="_blank" rel="noreferrer">
                    Baixar
                  </a>
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
