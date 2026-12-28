"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, ExternalLink, Layers, Loader2, Rocket, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { salvarIdentidadeAction } from "@/app/actions/identidade";
import { salvarModulosDesativadosAction } from "@/app/gestor/configuracoes/modulos/actions";
import { CATALOGO_MODULOS, detectarPresetAtivo, PRESETS_MODULOS_PERFIL } from "@/lib/modulos";
import type { PortalConfig } from "@/modules/portal/portal-config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function OnboardingExpressoCard({
  inicial,
}: {
  inicial: {
    nome: string;
    slug: string;
    logoUrl: string;
    corPrimaria: string;
    portalConfig: PortalConfig;
    modulosDesativados: string[];
  };
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [pendentePreset, startPreset] = useTransition();
  const [nome, setNome] = useState(inicial.nome);
  const [corPrimaria, setCorPrimaria] = useState(inicial.corPrimaria || "#CFA456");
  const [logoUrl, setLogoUrl] = useState(inicial.logoUrl);
  const [whatsapp, setWhatsapp] = useState(inicial.portalConfig.whatsapp);
  const [creci, setCreci] = useState(inicial.portalConfig.creci);
  const [concluido, setConcluido] = useState(false);
  const [presetSelecionado, setPresetSelecionado] = useState<string>(
    detectarPresetAtivo(inicial.modulosDesativados) ?? "imobiliaria_mcmv",
  );
  const [presetAplicado, setPresetAplicado] = useState<string | null>(
    detectarPresetAtivo(inicial.modulosDesativados),
  );

  function finalizarSetup(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await salvarIdentidadeAction({
        nome,
        logoUrl,
        corPrimaria,
        portalConfig: {
          ...inicial.portalConfig,
          whatsapp,
          creci,
        },
      });
      if (!r.ok) return void toast.error(r.erro);
      setConcluido(true);
      toast.success("Sua imobiliária está no ar! Site, Vitrine e Cartão Digital liberados.");
      router.refresh();
    });
  }

  function aplicarPreset() {
    const preset = PRESETS_MODULOS_PERFIL.find((p) => p.id === presetSelecionado);
    if (!preset) return;
    startPreset(async () => {
      const r = await salvarModulosDesativadosAction(preset.desativados);
      if (!r.ok) return void toast.error(r.erro);
      setPresetAplicado(preset.id);
      toast.success(`Perfil "${preset.nome}" aplicado! Os menus foram ajustados.`);
      router.refresh();
    });
  }

  function copiar(path: string, rotulo: string) {
    void navigator.clipboard.writeText(`${window.location.origin}${path}`);
    toast.success(`${rotulo} copiado!`);
  }

  const totalModulos = CATALOGO_MODULOS.length;

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Rocket className="size-6 text-primary" /> Onboarding Expresso (2 minutos)
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure os dados essenciais, escolha o perfil de módulos da sua operação e receba prontos o Site exclusivo, a Vitrine de Imóveis e os Cartões Digitais da equipe.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" /> Passo 1 · Identidade &amp; Contato
          </CardTitle>
          <CardDescription>Esses dados personalizam automaticamente seu site e todos os painéis.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={finalizarSetup} className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Nome comercial da imobiliária *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} required />
            </div>
            <div className="grid gap-1.5">
              <Label>WhatsApp comercial (com DDD)</Label>
              <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(61) 99999-9999" />
            </div>
            <div className="grid gap-1.5">
              <Label>CRECI</Label>
              <Input value={creci} onChange={(e) => setCreci(e.target.value)} placeholder="CRECI 12345-J" />
            </div>
            <div className="grid gap-1.5">
              <Label>Cor principal da marca</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(corPrimaria) ? corPrimaria : "#CFA456"}
                  onChange={(e) => setCorPrimaria(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border p-1"
                />
                <Input value={corPrimaria} onChange={(e) => setCorPrimaria(e.target.value)} className="font-mono" />
              </div>
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label>URL da Logo (opcional)</Label>
              <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://suaimobiliaria.com.br/logo.png" />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={pendente}>
                {pendente ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 size-4" />}
                Salvar e ativar meu ecossistema
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Layers className="size-4 text-primary" /> Passo 2 · Perfil da Operação (Presets de Módulos)
          </CardTitle>
          <CardDescription>
            Ligue e desligue automaticamente os menus de acordo com o foco da sua empresa. Você pode ajustar item por item depois em Configurações → Módulos.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {PRESETS_MODULOS_PERFIL.map((preset) => {
              const ativo = presetSelecionado === preset.id;
              const aplicado = presetAplicado === preset.id;
              const qtdAtivos = totalModulos - preset.desativados.length;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPresetSelecionado(preset.id)}
                  className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-colors ${
                    ativo
                      ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                      : "border-border bg-background hover:border-primary/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{preset.nome}</span>
                    {aplicado && <Badge variant="default" className="text-[10px]">Aplicado</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">{preset.descricao}</p>
                  <p className="text-[11px] font-medium text-primary">
                    {qtdAtivos} de {totalModulos} módulos ativos
                  </p>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={aplicarPreset} disabled={pendentePreset}>
              {pendentePreset ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 size-4" />}
              Aplicar perfil de módulos
            </Button>
            <Link href="/gestor/configuracoes/modulos" className="text-xs font-medium text-primary hover:underline">
              Personalizar módulo por módulo →
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card className={concluido ? "border-emerald-500/40 bg-emerald-500/[0.03]" : ""}>
        <CardHeader>
          <CardTitle className="text-base">Passo 3 · Seus 3 links prontos para divulgar</CardTitle>
          <CardDescription>Compartilhe na bio do Instagram, Google Meu Negócio e cartões NFC.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {[
            { titulo: "Site & Captação + Login", path: `/entrar/${inicial.slug}` },
            { titulo: "Vitrine de Imóveis", path: `/vitrine/${inicial.slug}` },
            { titulo: "Cartão Digital / Bio NFC", path: "/gestor/meu-cartao" },
          ].map((item) => (
            <div key={item.path} className="space-y-2 rounded-xl border bg-background p-3.5 text-xs">
              <p className="font-semibold">{item.titulo}</p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{item.path}</p>
              <div className="flex gap-1.5">
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => copiar(item.path, item.titulo)}>
                  <Copy className="mr-1 size-3" /> Copiar
                </Button>
                <Button asChild size="sm" className="h-7 text-xs">
                  <Link href={item.path} target="_blank">
                    <ExternalLink className="mr-1 size-3" /> Abrir
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
