"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Globe, Palette, Plus, RotateCcw, Save, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { salvarIdentidadeAction, verificarDnsDominioAction } from "@/app/actions/identidade";
import type { DepoimentoPortal, PortalConfig } from "@/modules/portal/portal-config";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
  inicial: {
    nome: string;
    slug: string;
    logoUrl: string;
    corPrimaria: string;
    pixelMetaId?: string;
    googleTagId?: string;
    portalConfig: PortalConfig;
  };
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [nome, setNome] = useState(inicial.nome);
  const [logoUrl, setLogoUrl] = useState(inicial.logoUrl);
  const [corPrimaria, setCorPrimaria] = useState(inicial.corPrimaria || "#e3261c");
  const [pixelMetaId, setPixelMetaId] = useState(inicial.pixelMetaId ?? "");
  const [googleTagId, setGoogleTagId] = useState(inicial.googleTagId ?? "");
  const [portal, setPortal] = useState<PortalConfig>(inicial.portalConfig);
  const [novoAutor, setNovoAutor] = useState("");
  const [novoPerfil, setNovoPerfil] = useState("");
  const [novoTexto, setNovoTexto] = useState("");
  const [statusDns, setStatusDns] = useState<{ configurado: boolean; mensagem: string } | null>(null);
  const [verificandoDns, startVerificarDns] = useTransition();

  function checarDns() {
    if (!portal.dominioProprio.trim()) {
      toast.error("Informe um domínio próprio antes de verificar o DNS.");
      return;
    }
    startVerificarDns(async () => {
      setStatusDns(null);
      const r = await verificarDnsDominioAction(portal.dominioProprio);
      if (!r.ok) return void toast.error(r.erro);
      setStatusDns({ configurado: r.data.configurado, mensagem: r.data.mensagem });
      if (r.data.configurado) toast.success("DNS verificado com sucesso!");
      else toast.info("Apontamento DNS ainda não propagado.");
    });
  }

  function adicionarDepoimento() {
    if (!novoAutor.trim() || !novoTexto.trim()) {
      toast.error("Informe o nome do cliente e o texto do depoimento.");
      return;
    }
    const item: DepoimentoPortal = {
      id: `dep-${Date.now()}`,
      autor: novoAutor.trim(),
      perfil: novoPerfil.trim() || "Cliente atendido",
      texto: novoTexto.trim(),
      nota: 5,
    };
    setPortal((p) => ({ ...p, depoimentos: [...p.depoimentos, item] }));
    setNovoAutor("");
    setNovoPerfil("");
    setNovoTexto("");
  }

  function salvar() {
    startTransition(async () => {
      const r = await salvarIdentidadeAction({
        nome,
        logoUrl: logoUrl.trim(),
        corPrimaria: corPrimaria.trim(),
        pixelMetaId: pixelMetaId.trim(),
        googleTagId: googleTagId.trim(),
        portalConfig: portal,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Identidade visual e configurações do site atualizadas!");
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
              <div className="space-y-2 border-t pt-3">
                <Label htmlFor="p-dominio" className="text-xs font-semibold">
                  Domínio próprio (White-Label Multi-Domínio)
                </Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="p-dominio"
                    placeholder="crm.suaimobiliaria.com.br"
                    value={portal.dominioProprio}
                    onChange={(e) => {
                      setPortal((p) => ({ ...p, dominioProprio: e.target.value }));
                      setStatusDns(null);
                    }}
                    className="min-w-48 flex-1 font-mono text-xs"
                  />
                  <Button type="button" size="sm" variant="outline" disabled={verificandoDns} onClick={checarDns}>
                    {verificandoDns ? "Verificando…" : "Verificar DNS"}
                  </Button>
                </div>
                {statusDns && (
                  <p
                    className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
                      statusDns.configurado
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {statusDns.mensagem}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  No seu provedor de DNS (Registro.br / Cloudflare), crie <strong>CNAME → cname.vercel-dns.com</strong> (subdomínio) ou <strong>A → 76.76.21.21</strong> (domínio raiz) e adicione o domínio nas configurações da Vercel. Depois salve abaixo.
                </p>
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

      {/* Editor Completo do Site / Portal White-Label */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="size-4 text-primary" /> Editor do Site da Imobiliária (/entrar/{inicial.slug})
          </CardTitle>
          <CardDescription>
            Personalize os textos, WhatsApp flutuante, CRECI, seções visíveis e depoimentos de clientes do seu site público.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="p-titulo">Título principal (Hero)</Label>
              <Input
                id="p-titulo"
                placeholder="Realizando o sonho da sua casa própria"
                value={portal.tituloHero}
                onChange={(e) => setPortal((p) => ({ ...p, tituloHero: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-whats">WhatsApp flutuante (com DDD)</Label>
              <Input
                id="p-whats"
                placeholder="(61) 99999-9999"
                value={portal.whatsapp}
                onChange={(e) => setPortal((p) => ({ ...p, whatsapp: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5 md:col-span-2">
              <Label htmlFor="p-sub">Subtítulo / Descrição do Hero</Label>
              <Textarea
                id="p-sub"
                rows={2}
                placeholder="Compra, venda, locação, ágio, financiamento e consórcio com atendimento sob medida."
                value={portal.subtituloHero}
                onChange={(e) => setPortal((p) => ({ ...p, subtituloHero: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-insta">Instagram (@usuario ou URL)</Label>
              <Input
                id="p-insta"
                placeholder="@virtusimobiliaria"
                value={portal.instagram}
                onChange={(e) => setPortal((p) => ({ ...p, instagram: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-creci">CRECI da Imobiliária</Label>
              <Input
                id="p-creci"
                placeholder="CRECI-DF 12345-J"
                value={portal.creci}
                onChange={(e) => setPortal((p) => ({ ...p, creci: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5 md:col-span-2">
              <Label htmlFor="p-end">Endereço comercial (exibido no rodapé)</Label>
              <Input
                id="p-end"
                placeholder="Brasília - DF"
                value={portal.endereco}
                onChange={(e) => setPortal((p) => ({ ...p, endereco: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-pixel">Pixel do Meta Ads (Facebook/Instagram)</Label>
              <Input
                id="p-pixel"
                placeholder="Ex.: 123456789012345"
                value={pixelMetaId}
                onChange={(e) => setPixelMetaId(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-gtm">Google Analytics / GTM (G-... ou GTM-...)</Label>
              <Input
                id="p-gtm"
                placeholder="Ex.: G-XXXXXXXXXX ou GTM-XXXXXXX"
                value={googleTagId}
                onChange={(e) => setGoogleTagId(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2 border-t pt-4">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Seções visíveis no site</Label>
            <div className="flex flex-wrap gap-4 text-sm">
              {[
                { key: "mostrarServicos" as const, label: "Serviços" },
                { key: "mostrarConsorcio" as const, label: "Consórcio (Embracon & VW)" },
                { key: "mostrarCalculadora" as const, label: "Calculadora de Poder de Compra" },
                { key: "mostrarDepoimentos" as const, label: "Depoimentos de Clientes" },
              ].map((s) => (
                <label key={s.key} className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={portal[s.key]}
                    onChange={(e) => setPortal((p) => ({ ...p, [s.key]: e.target.checked }))}
                    className="size-4 accent-primary"
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-3 border-t pt-4">
            <div>
              <Label className="text-sm font-semibold">Depoimentos de clientes (Prova Social)</Label>
              <p className="text-xs text-muted-foreground">
                Se deixar vazio, o site exibe depoimentos institucionais de demonstração.
              </p>
            </div>
            {portal.depoimentos.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {portal.depoimentos.map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                    <div>
                      <div className="flex items-center gap-1 font-semibold">
                        <Star className="size-3 fill-amber-400 text-amber-400" /> {d.autor}
                        <span className="font-normal text-muted-foreground">· {d.perfil}</span>
                      </div>
                      <p className="mt-1 text-muted-foreground">{d.texto}</p>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 shrink-0 text-destructive"
                      onClick={() =>
                        setPortal((p) => ({
                          ...p,
                          depoimentos: p.depoimentos.filter((x) => x.id !== d.id),
                        }))
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div className="grid gap-2 rounded-lg border border-dashed p-3 sm:grid-cols-3">
              <Input
                placeholder="Nome do cliente"
                value={novoAutor}
                onChange={(e) => setNovoAutor(e.target.value)}
              />
              <Input
                placeholder="Ex.: Financiamento Caixa / Consórcio"
                value={novoPerfil}
                onChange={(e) => setNovoPerfil(e.target.value)}
              />
              <Button type="button" variant="outline" size="sm" onClick={adicionarDepoimento}>
                <Plus className="mr-1.5 size-3.5" /> Adicionar depoimento
              </Button>
              <Textarea
                rows={2}
                placeholder="Texto do depoimento do cliente..."
                value={novoTexto}
                onChange={(e) => setNovoTexto(e.target.value)}
                className="sm:col-span-3"
              />
            </div>
          </div>

          <Button disabled={pendente} onClick={salvar} className="w-fit">
            <Save className="size-4" /> Salvar tudo (Identidade + Site)
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
