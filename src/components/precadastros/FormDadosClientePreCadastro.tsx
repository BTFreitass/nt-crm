"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ChevronDown, Loader2, Save, TriangleAlert, UserRound } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { mesclarEnderecoCep } from "@/lib/cep";
import { atualizarClientePreCadastroAction } from "@/app/actions/precadastros";
import {
  dadosPessoaSchema,
  ehAutonomoTexto,
  ehCasadoTexto,
  ESTADOS_CIVIS,
  extrairRegimeBens,
  normalizarEstadoCivilBase,
  OPCOES_3_ANOS_CARTEIRA,
  OPCOES_DEPENDENTES,
  REGIMES_BENS_CASAMENTO,
  REGIMES_TRABALHO,
  type DependenteDados,
} from "@/modules/leads/leads.schema";
import { BlocoDependentes } from "@/components/leads/BlocoDependentes";
import { apenasDigitos, mascaraMoeda } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const ROTULOS_CAMPOS_CLIENTE: Record<string, string> = {
  nome: "Nome completo",
  telefone: "Telefone",
  email: "E-mail",
  cpf: "CPF",
  cnpj: "CNPJ",
  cpfConjuge: "CPF do cônjuge",
  regimeBens: "Regime de bens (Casamento)",
  dependentes: "Dados dos dependentes",
  ocupacao: "Ocupação (Autônomo)",
  cep: "CEP",
};

type EntradaPessoa = z.input<typeof dadosPessoaSchema>;
export type ValoresPessoaPreCadastro = Partial<Record<Exclude<keyof EntradaPessoa, "dependentes">, string>> & {
  dependentes?: DependenteDados[];
};
const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function FormDadosClientePreCadastro({
  perfil,
  preCadastroId,
  inicial,
}: {
  perfil: Perfil;
  preCadastroId: string;
  inicial: ValoresPessoaPreCadastro;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [pendente, startTransition] = useTransition();

  const form = useForm<EntradaPessoa>({
    resolver: zodResolver(dadosPessoaSchema),
    defaultValues: {
      tipoPessoa: "PF",
      ...inicial,
      estadoCivil: normalizarEstadoCivilBase(inicial.estadoCivil),
      regimeBens: extrairRegimeBens(inicial.estadoCivil),
    } as EntradaPessoa,
  });

  const { register, formState, setValue, getValues, control } = form;
  const e = formState.errors as Record<string, { message?: string } | undefined>;
  const regimeAtual = useWatch({ control, name: "regimeTrabalho" });
  const profissaoAtual = useWatch({ control, name: "profissao" });
  const estadoCivilAtual = useWatch({ control, name: "estadoCivil" });
  const possuiDependentesAtual = useWatch({ control, name: "possuiDependentes" });
  const ehAutonomo = ehAutonomoTexto(String(regimeAtual ?? ""), String(profissaoAtual ?? ""));
  const ehCasado = ehCasadoTexto(String(estadoCivilAtual ?? ""));
  const temDependentes = possuiDependentesAtual === "Sim";

  const [ultimoCepBuscado, setUltimoCepBuscado] = useState<string>(() => apenasDigitos(String(inicial.cep ?? "")));

  async function buscarCep() {
    const cep = apenasDigitos(String(getValues("cep") ?? ""));
    if (cep.length !== 8) return;
    // 7.5: Só busca se o CEP mudou e nunca apaga campo preenchido com vazio.
    if (cep === ultimoCepBuscado) return;
    setBuscandoCep(true);
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await resp.json();
      if (d.erro) toast.error("CEP não encontrado.");
      else {
        setUltimoCepBuscado(cep);
        const mesclado = mesclarEnderecoCep(
          {
            endereco: String(getValues("endereco") ?? ""),
            bairro: String(getValues("bairro") ?? ""),
            cidade: String(getValues("cidade") ?? ""),
            uf: String(getValues("uf") ?? ""),
          },
          d,
        );
        setValue("endereco", mesclado.endereco);
        setValue("bairro", mesclado.bairro);
        setValue("cidade", mesclado.cidade);
        setValue("uf", mesclado.uf);
      }
    } catch {
      toast.error("Sem conexão. Não foi possível consultar o CEP agora.");
    } finally {
      setBuscandoCep(false);
    }
  }

  const camposComErro = Object.entries(e)
    .filter(([, err]) => Boolean(err && (err.message || Array.isArray(err))))
    .map(([k, err]) => ({
      campo: k,
      rotulo: ROTULOS_CAMPOS_CLIENTE[k] ?? k,
      mensagem: err?.message ?? "Campo inválido.",
    }));

  const enviar = form.handleSubmit(
    (dados) =>
      startTransition(async () => {
        setErro(null);
        const r = await executarAcaoSegura(() => atualizarClientePreCadastroAction(perfil, preCadastroId, dados));
        if (!r.ok) return setErro(r.erro);
        toast.success("Dados do cliente atualizados.");
        router.refresh();
      }),
    (erros) => {
      const lista = Object.keys(erros).map((k) => ROTULOS_CAMPOS_CLIENTE[k] ?? k);
      if (lista.length > 0) {
        toast.error(`Revise ou preencha os campos: ${lista.join(", ")}.`, { duration: 7000 });
        const primeiro = Object.keys(erros)[0];
        const el = document.getElementById(`pc-cli-${primeiro}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
      }
    },
  );

  const campo = (nome: keyof EntradaPessoa, rotulo: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="grid gap-1">
      <Label htmlFor={`pc-cli-${nome}`} className="text-xs">
        {rotulo}
      </Label>
      <Input id={`pc-cli-${nome}`} {...register(nome)} {...props} />
      {e[nome]?.message && <p className="text-xs text-destructive">{e[nome]?.message}</p>}
    </div>
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="size-4 text-primary" /> Dados completos do cliente
        </CardTitle>
        <Button type="button" variant="ghost" size="sm" onClick={() => setAberto(!aberto)}>
          <ChevronDown className={cn("size-4 transition", aberto && "rotate-180")} />
          {aberto ? "Recolher" : "Expandir"}
        </Button>
      </CardHeader>
      {aberto && (
        <CardContent>
          <form onSubmit={enviar} className="grid gap-4" noValidate>
            {erro && (
              <Alert variant="destructive">
                <AlertDescription>{erro}</AlertDescription>
              </Alert>
            )}
            {camposComErro.length > 0 && (
              <Alert variant="destructive">
                <TriangleAlert />
                <AlertDescription>
                  <strong>Faltam {camposComErro.length} informação(ões) obrigatória(s) ou válidas:</strong>{" "}
                  {camposComErro.map((c) => c.rotulo).join(", ")}.
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="grid gap-1">
                <Label htmlFor="pc-cli-tipoPessoa" className="text-xs">
                  Tipo (PF / PJ)
                </Label>
                <select id="pc-cli-tipoPessoa" className={sel} {...register("tipoPessoa")}>
                  <option value="PF">Pessoa Física (PF)</option>
                  <option value="PJ">Pessoa Jurídica (PJ)</option>
                </select>
              </div>
              <div className="sm:col-span-2">{campo("nome", "Nome completo *")}</div>
              {campo("telefone", "Telefone *", { inputMode: "tel" })}

              {campo("cpf", "CPF", { inputMode: "numeric", placeholder: "000.000.000-00" })}
              {campo("cnpj", "CNPJ (se PJ)", { inputMode: "numeric", placeholder: "00.000.000/0001-00" })}
              {campo("razaoSocial", "Razão Social (se PJ)")}
              {campo("email", "E-mail", { type: "email" })}

              {campo("rg", "RG / Documento")}
              {campo("orgaoEmissor", "Órgão emissor / UF", { placeholder: "SSP/SE" })}
              {campo("nascimento", "Data de nascimento", { type: "date" })}
              <div className="grid gap-1">
                <Label htmlFor="pc-cli-estadoCivil" className="text-xs">
                  Estado civil
                </Label>
                <select id="pc-cli-estadoCivil" className={sel} {...register("estadoCivil")}>
                  <option value="">—</option>
                  {[...new Set([...(normalizarEstadoCivilBase(inicial.estadoCivil) ? [normalizarEstadoCivilBase(inicial.estadoCivil)] : []), ...ESTADOS_CIVIS])].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </div>
              {ehCasado && (
                <div className="grid gap-1 sm:col-span-2">
                  <Label htmlFor="pc-cli-regimeBens" className="text-xs">
                    Regime de bens do casamento *
                  </Label>
                  <select
                    id="pc-cli-regimeBens"
                    className={cn(sel, "border-amber-500 ring-1 ring-amber-500/30")}
                    {...register("regimeBens")}
                  >
                    <option value="">Selecione o regime de bens…</option>
                    {REGIMES_BENS_CASAMENTO.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {e.regimeBens?.message && <p className="text-xs text-destructive">{e.regimeBens?.message}</p>}
                </div>
              )}

              {campo("nacionalidade", "Nacionalidade", { placeholder: "Brasileira" })}
              {campo("naturalidade", "Naturalidade (Cidade/UF)")}
              {campo("nomeMae", "Nome da mãe")}
              <div className="grid gap-1">
                <Label htmlFor="pc-cli-rendaFamiliar" className="text-xs">
                  Renda familiar (R$)
                </Label>
                <Input
                  id="pc-cli-rendaFamiliar"
                  inputMode="numeric"
                  placeholder="5.000,00"
                  {...register("rendaFamiliar", {
                    onChange: (ev) => setValue("rendaFamiliar", mascaraMoeda(ev.target.value), { shouldValidate: true }),
                  })}
                />
                {e.rendaFamiliar?.message && <p className="text-xs text-destructive">{e.rendaFamiliar?.message}</p>}
              </div>

              {campo("nomeConjuge", "Nome do cônjuge")}
              {campo("cpfConjuge", "CPF do cônjuge", { inputMode: "numeric", placeholder: "000.000.000-00" })}
              <div className="grid gap-1">
                <Label htmlFor="pc-cli-regimeTrabalho" className="text-xs">
                  Regime de trabalho
                </Label>
                <select id="pc-cli-regimeTrabalho" className={sel} {...register("regimeTrabalho")}>
                  <option value="">Selecione…</option>
                  {[...new Set([...(inicial.regimeTrabalho ? [inicial.regimeTrabalho] : []), ...REGIMES_TRABALHO])].map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              {campo("profissao", "Profissão", { placeholder: "Ex.: Autônomo, Vendedor…" })}

              {ehAutonomo && (
                <div className="sm:col-span-2 lg:col-span-4">
                  {campo("ocupacao", "O que a pessoa faz? (Ocupação / Atividade do Autônomo) *", {
                    placeholder: "Descreva a atividade exercida (ex.: Motorista de app, Comerciante, Cabeleireira, Eletricista…)",
                    required: true,
                    className: "border-amber-500 ring-1 ring-amber-500/30",
                  })}
                </div>
              )}
              {campo("empresaTrabalho", "Empresa onde trabalha")}
              {campo("dataAdmissao", "Data de admissão / início", { type: "date" })}
              <div className="grid gap-1">
                <Label htmlFor="pc-cli-tem3AnosCarteira" className="text-xs">
                  Tem 3 anos de carteira assinada?
                </Label>
                <select id="pc-cli-tem3AnosCarteira" className={sel} {...register("tem3AnosCarteira")}>
                  <option value="">Selecione…</option>
                  {OPCOES_3_ANOS_CARTEIRA.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="pc-cli-possuiDependentes" className="text-xs">
                  Possui dependente(s)?
                </Label>
                <select id="pc-cli-possuiDependentes" className={sel} {...register("possuiDependentes")}>
                  <option value="">Selecione…</option>
                  {OPCOES_DEPENDENTES.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <BlocoDependentes
                control={control}
                register={register}
                errors={formState.errors}
                visivel={temDependentes}
                prefixoId="pc-cli"
              />

              <div className="grid gap-1">
                <Label htmlFor="pc-cli-cep" className="text-xs">
                  CEP
                </Label>
                <div className="relative">
                  <Input id="pc-cli-cep" inputMode="numeric" placeholder="49000-000" {...register("cep", { onBlur: buscarCep })} />
                  {buscandoCep && <Loader2 className="absolute right-2 top-2.5 size-4 animate-spin text-muted-foreground" />}
                </div>
                {e.cep?.message && <p className="text-xs text-destructive">{e.cep?.message}</p>}
              </div>
              <div className="sm:col-span-2">{campo("endereco", "Endereço")}</div>
              {campo("numero", "Número")}
              {campo("complemento", "Complemento", { placeholder: "Apto, bloco…" })}
              {campo("bairro", "Bairro")}
              {campo("cidade", "Cidade")}
              {campo("uf", "UF", { maxLength: 2 })}

              <div className="grid gap-1 sm:col-span-2 lg:col-span-4">
                <Label htmlFor="pc-cli-observacoes" className="text-xs">
                  Observações gerais do cliente
                </Label>
                <Textarea
                  id="pc-cli-observacoes"
                  rows={3}
                  placeholder="Observações sobre renda, restrições, histórico profissional, composição familiar…"
                  {...register("observacoes")}
                />
                {e.observacoes?.message && <p className="text-xs text-destructive">{e.observacoes?.message}</p>}
              </div>
            </div>

            <div>
              <Button type="submit" size="sm" disabled={pendente}>
                {pendente ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar dados do cliente
              </Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  );
}
