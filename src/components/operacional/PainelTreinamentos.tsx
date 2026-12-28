"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, GraduationCap, PlayCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import { criarTreinamentoAction } from "@/app/actions/operacional";
import { urlExternaSegura } from "@/lib/seguranca";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TreinamentoUI {
  id: string;
  titulo: string;
  categoria: string;
  urlVideo: string;
  duracao: string | null;
  descricao: string | null;
}

export function PainelTreinamentos({
  podeCadastrar,
  videos,
}: {
  podeCadastrar: boolean;
  videos: TreinamentoUI[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();

  function criar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const r = await criarTreinamentoAction(fd);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Aula adicionada à Academia!");
      form.reset();
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <GraduationCap className="size-6 text-primary" />
          Academia &amp; Treinamentos
        </h1>
        <p className="text-sm text-muted-foreground">
          Biblioteca de vídeos curtos e playbooks comerciais para treinar novos corretores e dominar o NT CRM.
        </p>
      </div>

      <div className={`grid gap-6 ${podeCadastrar ? "lg:grid-cols-12" : ""}`}>
        {podeCadastrar && (
          <Card className="lg:col-span-4 h-fit">
            <CardHeader>
              <CardTitle className="text-base">Adicionar aula / vídeo</CardTitle>
              <CardDescription>Cole o link do YouTube, Vimeo ou Loom.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={criar} className="grid gap-3">
                <div className="grid gap-1">
                  <Label className="text-xs">Título da aula *</Label>
                  <Input name="titulo" required placeholder="Ex.: Como atender leads em 5 minutos" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1">
                    <Label className="text-xs">Categoria *</Label>
                    <Input name="categoria" required placeholder="Ex.: Vendas / CRM" />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Duração</Label>
                    <Input name="duracao" placeholder="Ex.: 08 min" />
                  </div>
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">URL do vídeo *</Label>
                  <Input name="urlVideo" type="url" required placeholder="https://youtube.com/watch?v=..." />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Descrição breve</Label>
                  <textarea
                    name="descricao"
                    rows={2}
                    placeholder="O que o corretor vai aprender nesta aula…"
                    className="w-full rounded-md border bg-background px-3 py-2 text-xs"
                  />
                </div>
                <Button type="submit" disabled={pendente} className="gap-1.5">
                  <Plus className="size-4" /> Publicar aula
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className={`grid content-start gap-3 sm:grid-cols-2 ${podeCadastrar ? "lg:col-span-8" : "lg:grid-cols-3"}`}>
          {videos.length === 0 ? (
            <Card className="sm:col-span-2">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhum vídeo de treinamento publicado ainda.
              </CardContent>
            </Card>
          ) : (
            videos.map((v) => (
              <Card key={v.id} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="text-[10px]">{v.categoria}</Badge>
                    {v.duracao && <span className="text-[11px] text-muted-foreground">{v.duracao}</span>}
                  </div>
                  <CardTitle className="mt-2 flex items-start gap-2 text-base">
                    <PlayCircle className="mt-0.5 size-4 shrink-0 text-primary" />
                    {v.titulo}
                  </CardTitle>
                  {v.descricao && <CardDescription className="text-xs">{v.descricao}</CardDescription>}
                </CardHeader>
                <CardContent>
                  {urlExternaSegura(v.urlVideo) ? (
                    <Button asChild size="sm" variant="outline" className="w-full gap-1.5 text-xs">
                      <a href={urlExternaSegura(v.urlVideo)!} target="_blank" rel="noreferrer">
                        Assistir aula <ExternalLink className="size-3.5" />
                      </a>
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">Link inválido</span>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
