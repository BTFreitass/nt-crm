import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Building2, Home, MapPin } from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import { estiloMarcaWhiteLabel } from "@/lib/cor-marca";
import { obterVitrinePublica } from "@/modules/vitrine/vitrine.service";
import { MarcaEmpresaPublica } from "@/components/shared/MarcaEmpresaPublica";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FormInteresseVitrine } from "./FormInteresseVitrine";

export const metadata: Metadata = { title: "Vitrine de Imóveis · NT CRM" };

export default async function VitrinePublicaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dados = await obterVitrinePublica(slug);
  if (!dados) notFound();

  const opcoesInteresse = [
    ...dados.lancamentos.map((l) => ({ label: `Lançamento: ${l.nome}`, empreendimentoId: l.id })),
    ...dados.imoveisAvulsos.map((i) => ({ label: `${i.codigo} · ${i.titulo}`, empreendimentoId: null })),
  ];

  return (
    <div className="min-h-screen bg-muted/30" style={estiloMarcaWhiteLabel(dados.empresa.corPrimaria)}>
      <MarcaEmpresaPublica
        nome={dados.empresa.nome}
        logoUrl={dados.empresa.logoUrl}
        corPrimaria={dados.empresa.corPrimaria}
        subtitulo="Vitrine oficial de imóveis"
        maxWidthClass="max-w-6xl"
        acoes={
          <>
            <a
              href={`/anuncie/${dados.empresa.slug}`}
              className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15"
            >
              Anuncie seu imóvel
            </a>
            <a
              href="#contato"
              className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Falar com corretor
            </a>
          </>
        }
      />

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-12">
        <div className="grid gap-8 lg:col-span-8 content-start">
          {/* Lançamentos */}
          <section className="grid gap-4">
            <div className="flex items-center justify-between">
              <h1 className="flex items-center gap-2 text-xl font-bold">
                <Building2 className="size-5 text-primary" /> Lançamentos ({dados.lancamentos.length})
              </h1>
            </div>
            {dados.lancamentos.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">Nenhum lançamento ativo no momento.</CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {dados.lancamentos.map((l) => (
                  <Card key={l.id} className="flex flex-col justify-between">
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <Badge>{l.statusObra}</Badge>
                        <Badge variant="outline">{l.unidadesDisponiveis} disponíveis</Badge>
                      </div>
                      <CardTitle className="mt-2 text-lg">{l.nome}</CardTitle>
                      <CardDescription className="flex items-center gap-1">
                        <MapPin className="size-3.5" /> {l.cidade}/{l.uf} · Obra {l.percentualObra}%
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 text-sm">
                      {l.tipologias.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {l.tipologias.map((t) => (
                            <Badge key={t} variant="secondary" className="text-[11px]">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {l.menorValor && (
                        <p className="text-base font-bold text-primary">A partir de {formatarMoeda(l.menorValor)}</p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Imóveis Avulsos */}
          <section className="grid gap-4">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Home className="size-5 text-primary" /> Imóveis prontos e revenda ({dados.imoveisAvulsos.length})
            </h2>
            {dados.imoveisAvulsos.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">Nenhum imóvel avulso publicado.</CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {dados.imoveisAvulsos.map((im) => (
                  <Card key={im.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Badge variant="secondary">{im.tipo}</Badge>
                        <span className="font-mono text-xs text-muted-foreground">{im.codigo}</span>
                      </div>
                      <CardTitle className="mt-1 text-base">{im.titulo}</CardTitle>
                      <CardDescription>
                        {im.bairro}, {im.cidade}/{im.uf} · {im.quartos} qts · {im.vagas} vaga(s)
                        {im.areaUtil ? ` · ${Number(im.areaUtil)} m²` : ""}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-1 text-sm font-bold text-primary">
                      {im.valorVenda && <p>Venda: {formatarMoeda(im.valorVenda)}</p>}
                      {im.valorLocacao && <p>Locação: {formatarMoeda(im.valorLocacao)}/mês</p>}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-6">
            <FormInteresseVitrine slug={dados.empresa.slug} opcoes={opcoesInteresse} />
          </div>
        </aside>
      </main>
    </div>
  );
}
