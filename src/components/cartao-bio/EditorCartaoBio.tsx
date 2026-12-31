"use client";

import { useEffect, useState, useTransition } from "react";
import QRCode from "qrcode";
import {
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  MousePointerClick,
  Plus,
  QrCode,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import type { CartaoBioDados } from "@/modules/cartao-bio/cartao-bio.service";
import { TEMAS_BIO, type LinkBioItem } from "@/modules/cartao-bio/temas-bio";
import { salvarMeuCartaoBioAction } from "@/app/actions/cartao-bio";
import { PaginaPublicaBio } from "@/components/cartao-bio/PaginaPublicaBio";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function sanitizarSlugDigitado(valor: string): string {
  const semProtocolo = valor.replace(/^https?:\/\/[^/]*\/?/i, "");
  return semProtocolo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-/, "")
    .slice(0, 36);
}

export function EditorCartaoBio({
  perfil,
  inicial,
}: {
  perfil: Perfil;
  inicial: CartaoBioDados;
}) {
  const [slug, setSlug] = useState(inicial.slug);
  const [slugSalvo, setSlugSalvo] = useState(inicial.slug);
  const [nome, setNome] = useState(inicial.nome);
  const [subtitulo, setSubtitulo] = useState(inicial.subtitulo ?? "");
  const [creci, setCreci] = useState(inicial.creci ?? "");
  const [bio, setBio] = useState(inicial.bio ?? "");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(inicial.avatarDataUrl);
  const [whatsapp, setWhatsapp] = useState(inicial.whatsapp ?? "");
  const [instagram, setInstagram] = useState(inicial.instagram ?? "");
  const [email, setEmail] = useState(inicial.email ?? "");
  const [tema, setTema] = useState(inicial.tema);
  const [estiloBotao, setEstiloBotao] = useState(inicial.estiloBotao);
  const [formatoBotao, setFormatoBotao] = useState(inicial.formatoBotao);
  const [links, setLinks] = useState<LinkBioItem[]>(inicial.links);
  const [mostrarFormularioLead, setMostrarFormularioLead] = useState(inicial.mostrarFormularioLead);
  const [mostrarVitrine, setMostrarVitrine] = useState(inicial.mostrarVitrine);
  const [ativo, setAtivo] = useState(inicial.ativo);
  const [pendente, startTransition] = useTransition();

  const origemPadrao =
    (process.env.NEXT_PUBLIC_APP_URL || "https://nt-crm-eight.vercel.app").replace(/\/$/, "");
  const [origemAtual, setOrigemAtual] = useState(origemPadrao);
  const urlPublica = `${origemAtual}/c/${slugSalvo}`;
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const slugAlteradoNaoSalvo = slug.replace(/-$/, "") !== slugSalvo;

  useEffect(() => {
    if (typeof window !== "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrigemAtual(window.location.origin);
    }
  }, []);

  useEffect(() => {
    let ativoEf = true;
    QRCode.toDataURL(urlPublica, { width: 260, margin: 1 })
      .then((data) => {
        if (ativoEf) setQrDataUrl(data);
      })
      .catch(() => {
        if (ativoEf) setQrDataUrl(null);
      });
    return () => {
      ativoEf = false;
    };
  }, [urlPublica]);

  function carregarAvatar(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Escolha uma imagem (JPG, PNG ou WEBP).");
      return;
    }
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => {
      img.onload = () => {
        const max = 360;
        const escala = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setAvatarDataUrl(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function salvar() {
    startTransition(async () => {
      const r = await salvarMeuCartaoBioAction(perfil, {
        slug,
        nome,
        subtitulo,
        creci,
        bio,
        avatarDataUrl: avatarDataUrl ?? "",
        whatsapp,
        instagram,
        email,
        tema,
        estiloBotao,
        formatoBotao,
        links,
        mostrarFormularioLead,
        mostrarVitrine,
        ativo,
      });
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setSlug(r.data.slug);
      setSlugSalvo(r.data.slug);
      toast.success("Cartão Digital / Link na Bio salvo e publicado!");
    });
  }

  const dadosPrevia: CartaoBioDados = {
    ...inicial,
    slug,
    nome: nome || inicial.nome,
    subtitulo,
    creci,
    bio,
    avatarDataUrl,
    whatsapp,
    instagram,
    email,
    tema,
    estiloBotao,
    formatoBotao,
    links,
    mostrarFormularioLead,
    mostrarVitrine,
    ativo,
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Smartphone className="size-6 text-primary" />
            Meu Cartão Digital · Link na Bio &amp; NFC
          </h1>
          <p className="text-sm text-muted-foreground">
            Coloque na bio do Instagram, no WhatsApp ou grave na sua tag NFC. Todo lead captado cai direto no seu Kanban!
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Eye className="size-3.5" /> {inicial.visualizacoes} visitas
          </Badge>
          <Badge variant="outline" className="gap-1">
            <MousePointerClick className="size-3.5" /> {inicial.cliques} leads
          </Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(urlPublica);
              toast.success("Link do seu Cartão Digital copiado!");
            }}
          >
            <Copy className="mr-1.5 size-3.5" /> Copiar link
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={`/c/${slugSalvo}`} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-1.5 size-3.5" /> Abrir página
            </a>
          </Button>
          <Button type="button" size="sm" disabled={pendente} onClick={salvar}>
            {pendente ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Save className="mr-1.5 size-3.5" />}
            Salvar cartão
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Coluna de edição */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Identidade &amp; Contato</CardTitle>
              <CardDescription>Seu endereço publicado: <code>/c/{slugSalvo}</code></CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Apelido na URL (slug)</Label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(sanitizarSlugDigitado(e.target.value))}
                  placeholder="ex.: bruno-freitas"
                />
                <p className="text-[11px] text-muted-foreground">
                  {slugAlteradoNaoSalvo
                    ? `Clique em "Salvar cartão" para publicar /c/${slug.replace(/-$/, "")}.`
                    : "Use apenas letras, números e hífen (não cole link do WhatsApp aqui)."}
                </p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nome exibido</Label>
                <Input value={nome} onChange={(e) => setNome(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Cargo / Subtítulo</Label>
                <Input value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} placeholder="Consultor Imobiliário" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">CRECI (opcional)</Label>
                <Input value={creci} onChange={(e) => setCreci(e.target.value)} placeholder="12345-F" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">WhatsApp (com DDD)</Label>
                <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="61999998888" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Instagram (@usuario)</Label>
                <Input value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@seuinsta" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">E-mail de contato</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seuemail@imobiliaria.com.br" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Bio / Apresentação curta</Label>
                <Textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-muted/40 px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  <Upload className="size-3.5" /> Enviar foto de perfil
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => carregarAvatar(e.target.files?.[0] ?? null)}
                  />
                </label>
                {avatarDataUrl && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAvatarDataUrl(null)} className="h-7 text-xs text-destructive">
                    Remover foto
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 12 Temas (meuslinks-bio) */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Aparência (12 temas prontos)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {TEMAS_BIO.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTema(t.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-lg border p-2 text-xs font-medium transition-all ${
                      tema === t.id ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/40"
                    }`}
                  >
                    <span
                      className="h-7 w-full rounded-md border border-black/10"
                      style={{ background: t.bgCss }}
                    />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Estilo dos botões</Label>
                  <select
                    value={estiloBotao}
                    onChange={(e) => setEstiloBotao(e.target.value)}
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="fill">Sólido</option>
                    <option value="outline">Contorno</option>
                    <option value="glass">Vidro (Glass)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Formato dos botões</Label>
                  <select
                    value={formatoBotao}
                    onChange={(e) => setFormatoBotao(e.target.value)}
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="pill">Pílula (Arredondado)</option>
                    <option value="round">Cantos suaves</option>
                    <option value="square">Quadrado</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={mostrarFormularioLead}
                    onChange={(e) => setMostrarFormularioLead(e.target.checked)}
                  />
                  Mostrar formulário “Quero simular meu imóvel” (cai no Kanban)
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={mostrarVitrine}
                    onChange={(e) => setMostrarVitrine(e.target.checked)}
                  />
                  Mostrar botão da Vitrine de Imóveis
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
                  Página pública ativa
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Links extras */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Links Extras (YouTube, Portfólio, Mapa...)</CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLinks((prev) => [...prev, { titulo: "", url: "https://" }])}
                  className="h-7 gap-1 text-xs"
                >
                  <Plus className="size-3" /> Adicionar link
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {links.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  WhatsApp, Salvar Contato NFC e Vitrine já aparecem automaticamente. Adicione links extras aqui se desejar.
                </p>
              ) : (
                links.map((lk, idx) => (
                  <div key={idx} className="grid gap-2 rounded-lg border p-2.5 sm:grid-cols-[1fr_1.4fr_auto]">
                    <Input
                      value={lk.titulo}
                      onChange={(e) =>
                        setLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, titulo: e.target.value } : x)))
                      }
                      placeholder="Título do botão"
                      className="h-8 text-xs"
                    />
                    <Input
                      value={lk.url}
                      onChange={(e) =>
                        setLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))
                      }
                      placeholder="https://..."
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 text-destructive"
                      onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* QR Code p/ NFC e Impressão */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <QrCode className="size-4 text-primary" /> QR Code &amp; Tag NFC
              </CardTitle>
              <CardDescription>
                Use esta URL para gravar no seu cartão NFC (app NFC Tools) ou imprima o QR Code abaixo no seu crachá / folder.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-4">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt="QR Code do Cartão Digital" className="size-28 rounded-lg border bg-white p-1.5" />
              ) : (
                <div className="flex size-28 items-center justify-center rounded-lg border bg-muted text-xs text-muted-foreground">
                  Gerando QR…
                </div>
              )}
              <div className="space-y-2 text-xs">
                <p className="font-mono text-muted-foreground">{urlPublica}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(urlPublica);
                      toast.success("Link copiado para gravar no NFC ou colar no Instagram!");
                    }}
                  >
                    <Copy className="mr-1.5 size-3.5" /> Copiar link para NFC / Instagram
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Prévia ao vivo em moldura de celular */}
        <div className="flex flex-col items-center">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Prévia ao vivo no celular</p>
          <div className="w-full max-w-[360px] overflow-hidden rounded-[2.2rem] border-[6px] border-zinc-800 shadow-2xl">
            <div className="max-h-[700px] overflow-y-auto">
              <PaginaPublicaBio cartao={dadosPrevia} modoPrevia />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
