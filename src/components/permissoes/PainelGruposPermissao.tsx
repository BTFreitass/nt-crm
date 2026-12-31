"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import type { DefinicaoPermissao, EscopoGrupo } from "@/modules/permissoes/permissoes.catalogo";
import { excluirGrupoAction, salvarGrupoAction } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

interface GrupoUI {
  id: string;
  nome: string;
  descricao: string | null;
  escopoPerfil: string;
  origemLabel: string;
  permissoes: string[];
  ativo: boolean;
  membros: Array<{ id: string; nome: string; email: string }>;
}

interface UsuarioUI {
  id: string;
  nome: string;
  email: string;
  perfis: string[];
}

export function PainelGruposPermissao({
  perfil,
  catalogo,
  grupos,
  usuarios,
}: {
  perfil: EscopoGrupo;
  catalogo: DefinicaoPermissao[];
  grupos: GrupoUI[];
  usuarios: UsuarioUI[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [permissoesSel, setPermissoesSel] = useState<string[]>([]);
  const [membrosSel, setMembrosSel] = useState<string[]>([]);
  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null);

  const modulos = Array.from(new Set(catalogo.map((c) => c.modulo)));
  const mapaRotulo = new Map(catalogo.map((c) => [c.chave, c.rotulo]));

  function limparFormulario() {
    setEditandoId(null);
    setNome("");
    setDescricao("");
    setPermissoesSel([]);
    setMembrosSel([]);
  }

  function carregarParaEdicao(g: GrupoUI) {
    setEditandoId(g.id);
    setNome(g.nome);
    setDescricao(g.descricao ?? "");
    setPermissoesSel(g.permissoes);
    setMembrosSel(g.membros.map((m) => m.id));
  }

  function togglePermissao(chave: string) {
    setPermissoesSel((atual) => (atual.includes(chave) ? atual.filter((x) => x !== chave) : [...atual, chave]));
  }

  function toggleMembro(id: string) {
    setMembrosSel((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await salvarGrupoAction(perfil, {
        id: editandoId ?? undefined,
        nome,
        descricao,
        permissoes: permissoesSel,
        membrosIds: membrosSel,
      });
      if (!res.ok) {
        toast.error(res.erro);
        return;
      }
      toast.success(editandoId ? "Grupo atualizado com sucesso!" : "Grupo criado com sucesso!");
      limparFormulario();
      router.refresh();
    });
  }

  function confirmarExclusao() {
    if (!excluindo) return;
    const alvo = excluindo;
    startTransition(async () => {
      const res = await excluirGrupoAction(perfil, alvo.id);
      if (!res.ok) {
        toast.error(res.erro);
        return;
      }
      setExcluindo(null);
      toast.success("Grupo excluído.");
      if (editandoId === alvo.id) limparFormulario();
      router.refresh();
    });
  }

  const tituloEscopo =
    perfil === "GESTOR"
      ? "Empresa (todos os módulos)"
      : perfil === "IMOBILIARIA"
        ? "Sua Imobiliária"
        : "Seu Correspondente Bancário";

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ShieldCheck className="size-6 text-primary" />
            Grupos e Permissões
          </h1>
          <p className="text-sm text-muted-foreground">
            Crie grupos personalizados de acesso para controlar o que cada membro pode ver e fazer em{" "}
            <strong className="text-foreground">{tituloEscopo}</strong>.
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          {grupos.length} grupo(s) · {usuarios.length} usuário(s) no escopo
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Lista de grupos */}
        <div className="grid content-start gap-4">
          {grupos.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhum grupo criado ainda. Use o formulário ao lado para criar seu primeiro grupo de permissões (ex.:
                <em> Coordenadores de Vendas</em>, <em>Analistas de Crédito</em>, <em>Corretores Sênior</em>).
              </CardContent>
            </Card>
          ) : (
            grupos.map((g) => (
              <Card key={g.id} className={editandoId === g.id ? "border-primary ring-1 ring-primary/30" : ""}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                        {g.nome}
                        <Badge variant="secondary" className="text-[10px]">
                          {g.origemLabel}
                        </Badge>
                      </CardTitle>
                      {g.descricao && <CardDescription className="mt-1">{g.descricao}</CardDescription>}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => carregarParaEdicao(g)} title="Editar grupo">
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 text-destructive hover:text-destructive"
                        onClick={() => setExcluindo({ id: g.id, nome: g.nome })}
                        title="Excluir grupo"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3 text-xs">
                  <div>
                    <p className="mb-1.5 font-medium text-muted-foreground">Permissões ({g.permissoes.length}):</p>
                    <div className="flex flex-wrap gap-1.5">
                      {g.permissoes.map((p) => (
                        <Badge key={p} variant="outline" className="text-[10px] font-normal">
                          {mapaRotulo.get(p) ?? p}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="border-t pt-2.5">
                    <p className="mb-1.5 flex items-center gap-1 font-medium text-muted-foreground">
                      <Users className="size-3.5" /> Membros ({g.membros.length}):
                    </p>
                    {g.membros.length === 0 ? (
                      <p className="text-muted-foreground">Nenhum usuário vinculado ainda.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {g.membros.map((m) => (
                          <span key={m.id} className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">
                            {m.nome}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Formulário Criar / Editar */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                {editandoId ? <Pencil className="size-4 text-primary" /> : <Plus className="size-4 text-primary" />}
                {editandoId ? "Editar grupo de permissões" : "Novo grupo de permissões"}
              </span>
              {editandoId && (
                <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={limparFormulario}>
                  Cancelar edição
                </Button>
              )}
            </CardTitle>
            <CardDescription>Defina as permissões e selecione os usuários que farão parte do grupo.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={salvar} className="grid gap-4">
              <div className="grid gap-1">
                <Label htmlFor="grupo-nome">Nome do grupo *</Label>
                <Input
                  id="grupo-nome"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Coordenadores de Plantão"
                />
              </div>

              <div className="grid gap-1">
                <Label htmlFor="grupo-desc">Descrição (opcional)</Label>
                <Input
                  id="grupo-desc"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Pode transferir leads, aprovar reservas e acompanhar metas"
                />
              </div>

              {/* Permissões por módulo */}
              <div className="grid gap-3 border-t pt-3">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5 text-xs font-semibold">
                    <CheckSquare className="size-3.5 text-primary" /> Permissões ({permissoesSel.length}/{catalogo.length})
                  </Label>
                  <div className="flex gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPermissoesSel(catalogo.map((c) => c.chave))}
                      className="text-primary hover:underline"
                    >
                      Marcar todas
                    </button>
                    <button
                      type="button"
                      onClick={() => setPermissoesSel([])}
                      className="text-muted-foreground hover:underline"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="grid max-h-72 gap-3 overflow-y-auto rounded-lg border bg-muted/20 p-3">
                  {modulos.map((mod) => (
                    <div key={mod} className="grid gap-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{mod}</p>
                      {catalogo
                        .filter((c) => c.modulo === mod)
                        .map((item) => {
                          const checked = permissoesSel.includes(item.chave);
                          return (
                            <label
                              key={item.chave}
                              className="flex cursor-pointer items-start gap-2 rounded-md p-1.5 text-xs hover:bg-muted/60"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermissao(item.chave)}
                                className="mt-0.5 accent-primary"
                              />
                              <span>
                                <span className="font-medium text-foreground">{item.rotulo}</span>
                                <span className="block text-[10px] text-muted-foreground">{item.descricao}</span>
                              </span>
                            </label>
                          );
                        })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Membros do grupo */}
              <div className="grid gap-2 border-t pt-3">
                <Label className="flex items-center gap-1.5 text-xs font-semibold">
                  <Users className="size-3.5 text-primary" /> Usuários vinculados ({membrosSel.length})
                </Label>
                {usuarios.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum usuário ativo disponível neste escopo.</p>
                ) : (
                  <div className="grid max-h-44 gap-1 overflow-y-auto rounded-lg border bg-muted/20 p-2.5">
                    {usuarios.map((u) => {
                      const checked = membrosSel.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/60"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleMembro(u.id)}
                              className="accent-primary"
                            />
                            <span className="font-medium">{u.nome}</span>
                          </span>
                          <span className="text-[10px] text-muted-foreground">{u.perfis.join(", ")}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <Button type="submit" disabled={pendente}>
                {pendente ? "Salvando..." : editandoId ? "Salvar alterações do grupo" : "Criar grupo de permissões"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo="Excluir grupo de permissões?"
        descricao={
          excluindo
            ? `Deseja excluir o grupo "${excluindo.nome}"? Os usuários vinculados perderão as permissões deste grupo.`
            : undefined
        }
        rotuloConfirmar="Excluir grupo"
        destrutivo
        carregando={pendente}
        onConfirmar={confirmarExclusao}
      />
    </div>
  );
}
