"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ExternalLink, FolderOpen, Megaphone, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import {
  criarComunicadoAction,
  criarMaterialAction,
  criarTemplateAction,
  excluirComunicadoAction,
  excluirMaterialAction,
  excluirTemplateAction,
} from "@/app/gestor/materiais/actions";

export function CentralMateriais({
  podeEditar,
  empreendimentos,
  materiais,
  comunicados,
  templates,
}: {
  podeEditar: boolean;
  empreendimentos: { id: string; nome: string }[];
  materiais: { id: string; titulo: string; tipo: string; url: string; descricao: string | null; empreendimentoNome: string | null }[];
  comunicados: { id: string; titulo: string; conteudo: string; destaque: boolean; autorNome: string; criadoEm: string }[];
  templates: { id: string; titulo: string; texto: string }[];
}) {
  const [pendente, startTransition] = useTransition();
  const [excluindo, setExcluindo] = useState<{ tipo: "comunicado" | "material" | "template"; id: string; titulo: string } | null>(null);

  // Form Material
  const [matTitulo, setMatTitulo] = useState("");
  const [matTipo, setMatTipo] = useState("BOOK");
  const [matUrl, setMatUrl] = useState("");
  const [matEmp, setMatEmp] = useState("");
  const [matDesc, setMatDesc] = useState("");

  // Form Comunicado
  const [comTitulo, setComTitulo] = useState("");
  const [comConteudo, setComConteudo] = useState("");
  const [comDestaque, setComDestaque] = useState(false);

  // Form Template
  const [tplTitulo, setTplTitulo] = useState("");
  const [tplTexto, setTplTexto] = useState("");

  function salvarMaterial(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await criarMaterialAction({
        titulo: matTitulo,
        tipo: matTipo,
        url: matUrl,
        empreendimentoId: matEmp || null,
        descricao: matDesc || null,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Material publicado!");
      setMatTitulo("");
      setMatUrl("");
      setMatDesc("");
    });
  }

  function salvarComunicado(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await criarComunicadoAction({ titulo: comTitulo, conteudo: comConteudo, destaque: comDestaque });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Comunicado publicado!");
      setComTitulo("");
      setComConteudo("");
      setComDestaque(false);
    });
  }

  function salvarTemplate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await criarTemplateAction({ titulo: tplTitulo, texto: tplTexto });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Template de WhatsApp criado!");
      setTplTitulo("");
      setTplTexto("");
    });
  }

  return (
    <div className="grid gap-6">
      {/* Comunicados */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="size-4 text-primary" /> Mural de comunicados e campanhas
          </CardTitle>
          <CardDescription>Avisos comerciais, bônus de vendas e novidades da equipe.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {podeEditar && (
            <form onSubmit={salvarComunicado} className="grid gap-3 rounded-md border bg-muted/30 p-3.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <Input value={comTitulo} onChange={(e) => setComTitulo(e.target.value)} placeholder="Título do comunicado" required />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={comDestaque} onChange={(e) => setComDestaque(e.target.checked)} />
                  Fixar em destaque
                </label>
              </div>
              <textarea
                rows={2}
                value={comConteudo}
                onChange={(e) => setComConteudo(e.target.value)}
                placeholder="Detalhes da campanha, premiação ou aviso..."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                required
              />
              <Button type="submit" size="sm" className="w-fit" disabled={pendente}>
                <Plus className="size-3.5" /> Publicar comunicado
              </Button>
            </form>
          )}
          {comunicados.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum comunicado publicado ainda.</p>
          ) : (
            <div className="grid gap-2.5">
              {comunicados.map((c) => (
                <div key={c.id} className={`rounded-md border p-3.5 text-sm ${c.destaque ? "border-primary/40 bg-primary/5" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold flex items-center gap-2">
                        {c.titulo}
                        {c.destaque && <Badge>Destaque</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {c.autorNome} · {new Date(c.criadoEm).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    {podeEditar && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        disabled={pendente}
                        onClick={() => setExcluindo({ tipo: "comunicado", id: c.id, titulo: c.titulo })}
                        title="Excluir comunicado"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{c.conteudo}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Materiais de empreendimentos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FolderOpen className="size-4 text-primary" /> Materiais de apoio (Books, Plantas, Vídeos, Tabelas)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {podeEditar && (
            <form onSubmit={salvarMaterial} className="grid gap-3 rounded-md border bg-muted/30 p-3.5 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label className="text-xs">Título</Label>
                <Input value={matTitulo} onChange={(e) => setMatTitulo(e.target.value)} placeholder="Ex.: Book digital 2026" required />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Tipo</Label>
                <select value={matTipo} onChange={(e) => setMatTipo(e.target.value)} className="flex h-9 rounded-md border bg-background px-2.5 text-sm">
                  {["BOOK", "PLANTA", "TABELA", "VIDEO", "LINK"].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Empreendimento (opcional)</Label>
                <select value={matEmp} onChange={(e) => setMatEmp(e.target.value)} className="flex h-9 rounded-md border bg-background px-2.5 text-sm">
                  <option value="">Geral</option>
                  {empreendimentos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Link (Google Drive, PDF, YouTube...)</Label>
                <Input type="url" value={matUrl} onChange={(e) => setMatUrl(e.target.value)} placeholder="https://..." required />
              </div>
              <div className="sm:col-span-2 flex gap-2">
                <Input value={matDesc} onChange={(e) => setMatDesc(e.target.value)} placeholder="Descrição breve (opcional)" />
                <Button type="submit" size="sm" disabled={pendente}>
                  <Plus className="size-3.5" /> Adicionar
                </Button>
              </div>
            </form>
          )}

          {materiais.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum material cadastrado.</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {materiais.map((m) => (
                <div key={m.id} className="flex flex-col justify-between gap-2 rounded-md border p-3 text-sm">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary">{m.tipo}</Badge>
                      {podeEditar && (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={pendente}
                          onClick={() => setExcluindo({ tipo: "material", id: m.id, titulo: m.titulo })}
                          title="Excluir material"
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      )}
                    </div>
                    <p className="mt-1.5 font-medium">{m.titulo}</p>
                    <p className="text-xs text-muted-foreground">{m.empreendimentoNome ?? "Material geral"}</p>
                    {m.descricao && <p className="mt-1 text-xs text-muted-foreground">{m.descricao}</p>}
                  </div>
                  <Button asChild size="sm" variant="outline" className="w-fit">
                    <a href={m.url} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-3.5" /> Abrir material
                    </a>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Templates WhatsApp (visível para Gestor editar) */}
      {podeEditar && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquareText className="size-4 text-primary" /> Templates de WhatsApp (ficha do lead)
            </CardTitle>
            <CardDescription>
              Use variáveis `{"{{nome}}"}`, `{"{{empreendimento}}"}` e `{"{{corretor}}"}` para preencher automaticamente.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <form onSubmit={salvarTemplate} className="grid gap-2.5 rounded-md border bg-muted/30 p-3.5">
              <Input value={tplTitulo} onChange={(e) => setTplTitulo(e.target.value)} placeholder="Nome do template (ex.: Convite plantão)" required />
              <textarea
                rows={2}
                value={tplTexto}
                onChange={(e) => setTplTexto(e.target.value)}
                placeholder="Olá {{nome}}! Sou {{corretor}}..."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                required
              />
              <Button type="submit" size="sm" className="w-fit" disabled={pendente}>
                <Plus className="size-3.5" /> Salvar template
              </Button>
            </form>
            <div className="grid gap-2">
              {templates.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-2 rounded-md border p-3 text-sm">
                  <div>
                    <p className="font-medium">{t.titulo}</p>
                    <p className="text-xs text-muted-foreground">{t.texto}</p>
                  </div>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={pendente}
                    onClick={() => setExcluindo({ tipo: "template", id: t.id, titulo: t.titulo })}
                    title="Excluir template"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      <DialogoConfirmacao
        aberto={Boolean(excluindo)}
        onFechar={() => setExcluindo(null)}
        titulo={
          excluindo?.tipo === "comunicado"
            ? "Excluir comunicado?"
            : excluindo?.tipo === "material"
              ? "Excluir material?"
              : "Excluir template de WhatsApp?"
        }
        descricao={`Tem certeza que deseja excluir "${excluindo?.titulo ?? ""}"? Esta ação não pode ser desfeita.`}
        rotuloConfirmar="Excluir"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindo) return;
          const alvo = excluindo;
          startTransition(async () => {
            const r =
              alvo.tipo === "comunicado"
                ? await excluirComunicadoAction(alvo.id)
                : alvo.tipo === "material"
                  ? await excluirMaterialAction(alvo.id)
                  : await excluirTemplateAction(alvo.id);
            setExcluindo(null);
            if (!r.ok) toast.error(r.erro);
            else toast.success("Item excluído.");
          });
        }}
      />
    </div>
  );
}
