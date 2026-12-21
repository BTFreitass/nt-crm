"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Globe, Palette, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { salvarIdentidadeAction } from "@/app/actions/identidade";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CORES_PRESET = [
  { nome: "NT Vermelho (Padrão)", hex: "#e3261c" },
  { nome: "Azul Corporativo", hex: "#2563eb" },
  { nome: "Esmeralda", hex: "#059669" },
  { nome: "Dourado Luxo", hex: "#b45309" },
  { nome: "Roxo Moderno", hex: "#7c3aed" },
  { nome: "Grafite", hex: "#334155" },
];

export function FormIdentidade({
  inicial,
}: {
  inicial: { nome: string; slug: string; logoUrl: string; corPrimaria: string };
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [nome, setNome] = useState(inicial.nome);
  const [logoUrl, setLogoUrl] = useState(inicial.logoUrl);
  const [corPrimaria, setCorPrimaria] = useState(inicial.corPrimaria || "#e3261c");

  function salvar() {
    startTransition(async () => {
      const r = await salvarIdentidadeAction({
        nome,
        logoUrl: logoUrl.trim(),
        corPrimaria: corPrimaria.trim(),
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Identidade visual (White-Label) atualizada!");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Palette className="size-6 text-primary" /> Identidade Visual (White-Label)
        </h1>
        <p className="text-sm text-muted-foreground">
          Personalize o nome comercial, a logo e a cor principal da sua imobiliária. Aplicado nos painéis, Propostas e Vitrine Pública.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Marca da empresa</CardTitle>
            <CardDescription>Slug da Vitrine Pública: /vitrine/{inicial.slug}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="wl-nome">Nome comercial</Label>
              <Input id="wl-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="wl-logo">URL da Logo (PNG/SVG transparente)</Label>
              <Input
                id="wl-logo"
                placeholder="https://suaimobiliaria.com.br/logo.png"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">Deixe em branco para usar a marca padrão NT CRM.</p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="wl-cor">Cor principal</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Selecionar cor principal"
                  value={/^#[0-9a-fA-F]{6}$/.test(corPrimaria) ? corPrimaria : "#e3261c"}
                  onChange={(e) => setCorPrimaria(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border bg-background p-1"
                />
                <Input id="wl-cor" value={corPrimaria} onChange={(e) => setCorPrimaria(e.target.value)} className="w-32 font-mono" />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCorPrimaria("#e3261c");
                    setLogoUrl("");
                  }}
                >
                  <RotateCcw className="size-3.5" /> Padrão
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {CORES_PRESET.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setCorPrimaria(c.hex)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:border-foreground"
                  >
                    <span className="size-3 rounded-full" style={{ background: c.hex }} />
                    {c.nome}
                  </button>
                ))}
              </div>
            </div>

            <Button disabled={pendente} onClick={salvar} className="w-fit">
              <Save className="size-4" /> Salvar identidade
            </Button>
          </CardContent>
        </Card>

        {inicial.slug && (
          <Card className="h-fit border-amber-500/30 bg-amber-500/[0.03]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Globe className="size-4 text-amber-500" /> Site / Portal de Login Exclusivo
              </CardTitle>
              <CardDescription>
                Toda imobiliária ganha um site exclusivo com sua marca, serviços, imóveis e tela de login integrada para a equipe!
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-md border bg-background px-3 py-2 font-mono text-xs">
                /entrar/{inicial.slug}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const url = `${window.location.origin}/entrar/${inicial.slug}`;
                    void navigator.clipboard.writeText(url);
                    toast.success("Link do Portal de Login exclusivo copiado!");
                  }}
                >
                  <Copy className="mr-1.5 size-3.5" /> Copiar link de login
                </Button>
                <Button asChild size="sm">
                  <a href={`/entrar/${inicial.slug}`} target="_blank" rel="noreferrer">
                    <ExternalLink className="mr-1.5 size-3.5" /> Abrir Portal da Empresa
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pré-visualização</CardTitle>
            <CardDescription>Como sua marca aparecerá no topo do sistema e nas propostas</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex items-center justify-between rounded-lg border bg-background p-4">
              <div className="flex items-center gap-2.5">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt={nome} className="h-8 max-w-36 object-contain" />
                ) : (
                  <span className="text-lg font-bold tracking-tight" style={{ color: corPrimaria }}>
                    {nome || "Sua Imobiliária"}
                  </span>
                )}
              </div>
              <span
                className="rounded-md px-3 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(corPrimaria) ? corPrimaria : "#e3261c" }}
              >
                Novo lead
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Ao salvar, a nova cor principal e a logo são aplicadas imediatamente em todos os painéis da sua empresa.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
