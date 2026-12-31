"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ChevronDown, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { mesclarEnderecoCep } from "@/lib/cep";
import { atualizarLeadAction, criarLeadAction, verificarDuplicidadeAction } from "@/app/actions/leads";
import {
  dadosLeadSchema,
  ehAutonomoTexto,
  ehCasadoTexto,
  ESTADOS_CIVIS,
  extrairRegimeBens,
  normalizarEstadoCivilBase,
  novoLeadSchema,
  novoLeadSemEmpreendimentoSchema,
  OPCOES_3_ANOS_CARTEIRA,
  OPCOES_DEPENDENTES,
  ORIGENS,
  REGIMES_BENS_CASAMENTO,
  REGIMES_TRABALHO,
  TIPOS_IMOVEL_LEAD,
  type DependenteDados,
} from "@/modules/leads/leads.schema";
import { BlocoDependentes } from "./BlocoDependentes";
import { apenasDigitos, mascaraMoeda } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const ROTULOS_CAMPOS_LEAD: Record<string, string> = {
  nome: "Nome completo",
  nascimento: "Data de nascimento",
  cpf: "CPF",
  cnpj: "CNPJ",
  razaoSocial: "Razão Social",
  rg: "RG",
  regimeTrabalho: "Regime de trabalho / Autônomo",
  profissao: "Profissão",
  ocupacao: "Ocupação (Autônomo)",
  rendaFamiliar: "Renda (R$)",
  tem3AnosCarteira: "Tem 3 anos de carteira assinada?",
  telefone: "Telefone",
  email: "E-mail",
  estadoCivil: "Estado civil",
  regimeBens: "Regime de bens (Casamento)",
  possuiDependentes: "Possui dependente(s)?",
  dependentes: "Dados dos dependentes",
  empreendimentoId: "Empreendimento",
  corretorId: "Corretor responsável",
  cep: "CEP",
  cpfConjuge: "CPF do cônjuge",
};

type Entrada = z.input<typeof novoLeadSchema>;
const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export type ValoresLead = Partial<Record<Exclude<keyof Entrada, "dependentes">, string>> & {
  dependentes?: DependenteDados[];
};

export function FormLead({
  perfil,
  base,
  modo,
  leadId,
  inicial,
  empreendimentos,
  corretores,
  empreendimentoOpcional = false,
}: {
  perfil: Perfil;
  base: string;
  modo: "novo" | "editar";
  leadId?: string;
  inicial?: ValoresLead;
  empreendimentos: { id: string; nome: string }[];
  corretores?: { id: string; nome: string }[];
  /** Painel Consórcio: lead sem empreendimento é permitido. */
  empreendimentoOpcional?: boolean;
}) {
  const router = useRouter();
  const [mais, setMais] = useState(modo === "editar");
  const [aviso, setAviso] = useState("");
  const [bloqueadoDuplicado, setBloqueadoDuplicado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [pendente, startTransition] = useTransition();

  const schema = modo === "novo" ? (empreendimentoOpcional ? novoLeadSemEmpreendimentoSchema : novoLeadSchema) : dadosLeadSchema;
  const form = useForm<Entrada>({
    resolver: zodResolver(schema as typeof novoLeadSchema),
    defaultValues: {
      tipoPessoa: "PF",
      origem: "Cadastro manual",
      empreendimentoId: empreendimentos.length === 1 ? empreendimentos[0].id : "",
      ...inicial,
      estadoCivil: normalizarEstadoCivilBase(inicial?.estadoCivil),
      regimeBens: extrairRegimeBens(inicial?.estadoCivil),
    } as Entrada,
  });
  const { register, formState, setValue, getValues, control } = form;
  const e = formState.errors as Record<string, { message?: string } | undefined>;
  const tipoPessoaAtual = useWatch({ control, name: "tipoPessoa" });
  const regimeAtual = useWatch({ control, name: "regimeTrabalho" });
  const profissaoAtual = useWatch({ control, name: "profissao" });
  const estadoCivilAtual = useWatch({ control, name: "estadoCivil" });
  const possuiDependentesAtual = useWatch({ control, name: "possuiDependentes" });
  const ehAutonomo = ehAutonomoTexto(String(regimeAtual ?? ""), String(profissaoAtual ?? ""));
  const ehCasado = ehCasadoTexto(String(estadoCivilAtual ?? ""));
  const ehPJ = tipoPessoaAtual === "PJ";
  const temDependentes = possuiDependentesAtual === "Sim";

  async function checarDuplicidade() {
    if (modo !== "novo") return;
    const { telefone, email, cpf, cnpj } = getValues();
    const tel = apenasDigitos(String(telefone ?? ""));
    const cpfDig = apenasDigitos(String(cpf ?? ""));
    const cnpjDig = apenasDigitos(String(cnpj ?? ""));
    if (tel.length < 10 && !email && cpfDig.length < 11 && cnpjDig.length < 14) {
      setAviso("");
      setBloqueadoDuplicado(false);
      return;
    }
    const r = await verificarDuplicidadeAction(perfil, {
      telefone: tel,
      email: String(email ?? ""),
      cpf: cpfDig,
      cnpj: cnpjDig,
    });
    if (r.ok && r.data.existe) {
      setAviso(r.data.mensagem);
      setBloqueadoDuplicado(Boolean(r.data.bloqueado));
    } else {
      setAviso("");
      setBloqueadoDuplicado(false);
    }
  }

  const [ultimoCepBuscado, setUltimoCepBuscado] = useState<string>(() => apenasDigitos(String(inicial?.cep ?? "")));

  async function buscarCep() {
    const cep = apenasDigitos(String(getValues("cep") ?? ""));
    if (cep.length !== 8) return;
    // 7.5: Busca apenas se o CEP realmente mudou e nunca sobrescreve campo preenchido por vazio.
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
      rotulo: ROTULOS_CAMPOS_LEAD[k] ?? k,
      mensagem: err?.message ?? "Campo obrigatório.",
    }));

  const enviar = form.handleSubmit(
    (dados) =>
      startTransition(async () => {
        setErro(null);
        if (modo === "novo") {
          const r = await executarAcaoSegura(() => criarLeadAction(perfil, dados));
          if (!r.ok) return setErro(r.erro);
          toast.success(r.data.pessoaReaproveitada ? "Lead criado. A pessoa já existia e o cadastro foi reaproveitado." : "Lead criado.");
          router.push(`${base}/leads/${r.data.id}`);
        } else {
          const r = await executarAcaoSegura(() => atualizarLeadAction(perfil, leadId!, dados));
          if (!r.ok) return setErro(r.erro);
          toast.success("Dados salvos.");
          router.refresh();
        }
      }),
    (erros) => {
      const lista = Object.keys(erros).map((k) => ROTULOS_CAMPOS_LEAD[k] ?? k);
      if (lista.length > 0) {
        toast.error(`Faltam informações obrigatórias: ${lista.join(", ")}.`, { duration: 7000 });
        const primeiro = Object.keys(erros)[0];
        const el = document.getElementById(`f-${primeiro}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
      }
    },
  );

  const campo = (nome: keyof Entrada, rotulo: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`f-${nome}`}>{rotulo}</Label>
      <Input id={`f-${nome}`} {...register(nome)} {...props} />
      {e[nome]?.message && <p className="text-xs text-destructive">{e[nome]?.message}</p>}
    </div>
  );

  return (
    <form onSubmit={enviar} className="grid gap-5" noValidate>
      {erro && (
        <Alert variant="destructive">
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}
      {camposComErro.length > 0 && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            <strong>Faltam {camposComErro.length} informação(ões) obrigatória(s) para concluir o cadastro:</strong>{" "}
            {camposComErro.map((c) => c.rotulo).join(", ")}.
          </AlertDescription>
        </Alert>
      )}
      {aviso && (
        <Alert variant={bloqueadoDuplicado ? "destructive" : "default"}>
          <TriangleAlert />
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}

      {/* Cadastro rápido no modo novo (VIS-24): apenas os dados essenciais acima da dobra */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          {campo("nome", "Nome completo *", { autoFocus: modo === "novo" })}
        </div>
        {campo("telefone", "Telefone *", { inputMode: "tel", placeholder: "(79) 99999-0000", onBlur: checarDuplicidade })}
        <div className="grid gap-1.5">
          <Label htmlFor="f-empreendimentoId">Empreendimento{modo === "novo" && !empreendimentoOpcional ? " *" : ""}</Label>
          <select id="f-empreendimentoId" className={sel} {...register("empreendimentoId")}>
            <option value="">{empreendimentoOpcional ? "Nenhum (opcional)" : "Selecione…"}</option>
            {empreendimentos.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
          {e.empreendimentoId?.message && <p className="text-xs text-destructive">{e.empreendimentoId.message}</p>}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="f-origem">Origem</Label>
          <select id="f-origem" className={sel} {...register("origem")}>
            {[...new Set([...(inicial?.origem ? [inicial.origem] : []), ...ORIGENS])].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="f-tipoImovel">Tipo de imóvel (Novo / Usado)</Label>
          <select id="f-tipoImovel" className={sel} {...register("tipoImovel")}>
            <option value="">Selecione…</option>
            {TIPOS_IMOVEL_LEAD.map((t) => (
              <option key={t} value={t}>
                {t === "Novo e Usado" ? "Novo e Usado (ambas as opções)" : `Imóvel ${t}`}
              </option>
            ))}
          </select>
        </div>

        {modo === "novo" && corretores && (
          <div className="grid gap-1.5">
            <Label htmlFor="f-corretorId">Corretor responsável</Label>
            <select id="f-corretorId" className={sel} {...register("corretorId")}>
              <option value="">{perfil === "GESTOR" ? "Sem corretor (distribuir depois)" : "Selecione…"}</option>
              {corretores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <button type="button" className="flex w-fit items-center gap-1 text-sm font-medium text-primary" onClick={() => setMais(!mais)}>
        <ChevronDown className={cn("size-4 transition", mais && "rotate-180")} />
        {modo === "novo"
          ? "Dados completos do cliente (opcional agora — exigidos no Pré-cadastro)"
          : "Dados completos do cliente (documentos, renda, endereço, cônjuge e observações)"}
      </button>

      {mais && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor="f-tipoPessoa">Tipo de cliente (PF / PJ)</Label>
            <select id="f-tipoPessoa" className={sel} {...register("tipoPessoa")}>
              <option value="PF">Pessoa Física (PF · CPF)</option>
              <option value="PJ">Pessoa Jurídica (PJ · CNPJ)</option>
            </select>
          </div>
          {campo("nascimento", "Data de nascimento", { type: "date" })}
          {campo("cpf", ehPJ ? "CPF (opcional p/ PJ)" : "CPF (verifica duplicidade)", {
            inputMode: "numeric",
            placeholder: "000.000.000-00",
            onBlur: checarDuplicidade,
          })}
          {campo("rg", "RG", { placeholder: "Número do RG" })}

          {ehPJ && (
            <>
              {campo("cnpj", "CNPJ (verifica duplicidade)", {
                inputMode: "numeric",
                placeholder: "00.000.000/0001-00",
                onBlur: checarDuplicidade,
              })}
              <div className="sm:col-span-2">
                {campo("razaoSocial", "Razão Social", { placeholder: "Razão social da empresa" })}
              </div>
            </>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="f-regimeTrabalho">Regime de trabalho / Autônomo</Label>
            <select id="f-regimeTrabalho" className={sel} {...register("regimeTrabalho")}>
              <option value="">Selecione…</option>
              {[...new Set([...(inicial?.regimeTrabalho ? [inicial.regimeTrabalho] : []), ...REGIMES_TRABALHO])].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {e.regimeTrabalho?.message && <p className="text-xs text-destructive">{e.regimeTrabalho?.message}</p>}
          </div>
          {campo("profissao", "Profissão", { placeholder: "Ex.: Autônomo, Vendedor, Engenheiro…" })}
          <div className="grid gap-1.5">
            <Label htmlFor="f-rendaFamiliar">Renda (R$)</Label>
            <Input
              id="f-rendaFamiliar"
              inputMode="numeric"
              placeholder="5.000,00"
              {...register("rendaFamiliar", {
                onChange: (ev) => setValue("rendaFamiliar", mascaraMoeda(ev.target.value), { shouldValidate: true }),
              })}
            />
            {e.rendaFamiliar?.message && <p className="text-xs text-destructive">{e.rendaFamiliar?.message}</p>}
          </div>

          {ehAutonomo && (
            <div className="sm:col-span-2 lg:col-span-3">
              {campo("ocupacao", "O que a pessoa faz? (Ocupação / Atividade do Autônomo)", {
                placeholder: "Descreva a atividade exercida (ex.: Motorista de app, Comerciante, Cabeleireira, Eletricista…)",
                className: "border-amber-500 ring-1 ring-amber-500/30",
              })}
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="f-tem3AnosCarteira">Tem 3 anos de carteira assinada?</Label>
            <select id="f-tem3AnosCarteira" className={sel} {...register("tem3AnosCarteira")}>
              <option value="">Selecione…</option>
              {OPCOES_3_ANOS_CARTEIRA.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            {e.tem3AnosCarteira?.message && <p className="text-xs text-destructive">{e.tem3AnosCarteira?.message}</p>}
          </div>
          {campo("email", "E-mail", { type: "email", onBlur: checarDuplicidade })}

          <div className="grid gap-1.5">
            <Label htmlFor="f-estadoCivil">Estado civil</Label>
            <select id="f-estadoCivil" className={sel} {...register("estadoCivil")}>
              <option value="">Selecione…</option>
              {[...new Set([...(normalizarEstadoCivilBase(inicial?.estadoCivil) ? [normalizarEstadoCivilBase(inicial?.estadoCivil)] : []), ...ESTADOS_CIVIS])].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            {e.estadoCivil?.message && <p className="text-xs text-destructive">{e.estadoCivil?.message}</p>}
          </div>
          {ehCasado && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="f-regimeBens">Regime de bens do casamento</Label>
              <select
                id="f-regimeBens"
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
          <div className="grid gap-1.5">
            <Label htmlFor="f-possuiDependentes">Possui dependente(s)?</Label>
            <select id="f-possuiDependentes" className={sel} {...register("possuiDependentes")}>
              <option value="">Selecione…</option>
              {OPCOES_DEPENDENTES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            {e.possuiDependentes?.message && <p className="text-xs text-destructive">{e.possuiDependentes?.message}</p>}
          </div>

          <BlocoDependentes
            control={control}
            register={register}
            errors={formState.errors}
            visivel={temDependentes}
            prefixoId="f"
          />

          {campo("midia", "Mídia", { placeholder: "Meta, Google, Portal…" })}
          {campo("pdv", "PDV", { placeholder: "Estande, plantão…" })}
          {campo("tags", "Tags (separadas por vírgula)", { placeholder: "MCMV, FGTS" })}
          {campo("orgaoEmissor", "Órgão emissor / UF", { placeholder: "SSP/SE" })}
          {campo("nacionalidade", "Nacionalidade", { placeholder: "Brasileira" })}
          {campo("naturalidade", "Naturalidade (Cidade/UF)", { placeholder: "Aracaju/SE" })}
          {campo("nomeMae", "Nome da mãe")}
          {campo("nomeConjuge", "Nome do cônjuge")}
          {campo("cpfConjuge", "CPF do cônjuge", { inputMode: "numeric", placeholder: "000.000.000-00" })}
          {campo("empresaTrabalho", "Empresa onde trabalha", { placeholder: "Nome da empresa ou empregador" })}
          {campo("dataAdmissao", "Data de admissão / início", { type: "date" })}
          {!ehPJ && campo("cnpj", "CNPJ (se PJ)", { inputMode: "numeric", placeholder: "00.000.000/0001-00", onBlur: checarDuplicidade })}
          {!ehPJ && campo("razaoSocial", "Razão Social (se PJ)")}

          <div className="grid gap-1.5">
            <Label htmlFor="f-cep">CEP</Label>
            <div className="relative">
              <Input id="f-cep" inputMode="numeric" placeholder="49000-000" {...register("cep", { onBlur: buscarCep })} />
              {buscandoCep && <Loader2 className="absolute right-2 top-2.5 size-4 animate-spin text-muted-foreground" />}
            </div>
            {e.cep?.message && <p className="text-xs text-destructive">{e.cep?.message}</p>}
          </div>
          <div className="sm:col-span-2">{campo("endereco", "Endereço")}</div>
          {campo("numero", "Número")}
          {campo("complemento", "Complemento", { placeholder: "Apto, bloco, casa…" })}
          {campo("bairro", "Bairro")}
          <div className="grid grid-cols-[1fr_4.5rem] gap-2">
            {campo("cidade", "Cidade")}
            {campo("uf", "UF", { maxLength: 2 })}
          </div>
          <div className="grid gap-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="f-observacoes">Observações gerais do cliente</Label>
            <Textarea
              id="f-observacoes"
              rows={3}
              placeholder="Informações adicionais sobre renda, composição familiar, restrições, histórico profissional…"
              {...register("observacoes")}
            />
            {e.observacoes?.message && <p className="text-xs text-destructive">{e.observacoes?.message}</p>}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={pendente || (modo === "novo" && bloqueadoDuplicado)}>
          {pendente && <Loader2 className="animate-spin" />} {modo === "novo" ? "Cadastrar lead" : "Salvar dados"}
        </Button>
        {modo === "novo" && (
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
