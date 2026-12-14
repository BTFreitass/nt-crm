"use client";

import { useEffect } from "react";
import { useFieldArray, type Control, type FieldErrors, type FieldValues, type Path, type UseFormRegister } from "react-hook-form";
import { Plus, Trash2, Users } from "lucide-react";
import { PARENTESCOS_DEPENDENTE } from "@/modules/leads/leads.schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

/**
 * Bloco dinâmico de dependentes: abre automaticamente quando "Possui dependente(s)?" = "Sim",
 * permite preencher Nome, Data de nascimento, CPF e Parentesco, e acrescentar quantos forem necessários.
 */
export function BlocoDependentes<T extends FieldValues>({
  control,
  register,
  errors,
  visivel,
  prefixoId,
}: {
  control: Control<T>;
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  visivel: boolean;
  prefixoId: string;
}) {
  const { fields, append, remove } = useFieldArray({
    control: control as unknown as Control<{ dependentes: { nome: string; cpf: string; nascimento: string; parentesco: string }[] }>,
    name: "dependentes",
  });

  // Ao marcar "Sim" pela primeira vez, já abre 1 dependente pronto para preencher
  useEffect(() => {
    if (visivel && fields.length === 0) {
      append({ nome: "", cpf: "", nascimento: "", parentesco: "Filho(a)" }, { shouldFocus: false });
    }
  }, [visivel, fields.length, append]);

  if (!visivel) return null;

  const erroLista = errors.dependentes as
    | { message?: string; root?: { message?: string } }
    | Array<{
        nome?: { message?: string };
        nascimento?: { message?: string };
        cpf?: { message?: string };
        parentesco?: { message?: string };
      }>
    | undefined;
  const mensagemGeral =
    !Array.isArray(erroLista) ? (erroLista?.message ?? erroLista?.root?.message) : undefined;

  return (
    <div className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3.5 sm:col-span-2 lg:col-span-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">Dados dos dependentes ({fields.length}) <span className="font-normal text-muted-foreground">(opcional)</span></p>
            <p className="text-xs text-muted-foreground">
              Preencha se já tiver os dados disponíveis e clique em &ldquo;+ Adicionar dependente&rdquo; se houver mais de um.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 gap-1 border-primary/40 text-primary hover:bg-primary/10"
          onClick={() => append({ nome: "", cpf: "", nascimento: "", parentesco: "Filho(a)" })}
        >
          <Plus className="size-3.5" /> Adicionar dependente
        </Button>
      </div>

      {mensagemGeral && <p className="text-xs font-medium text-destructive">{mensagemGeral}</p>}

      <div className="grid gap-2.5">
        {fields.map((field, index) => {
          const itemErro = Array.isArray(erroLista) ? erroLista[index] : undefined;
          return (
            <div
              key={field.id}
              className="grid gap-2.5 rounded-md border bg-background p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end"
            >
              <div className="grid gap-1">
                <Label htmlFor={`${prefixoId}-dep-nome-${index}`} className="text-xs">
                  Nome do dependente {index + 1}
                </Label>
                <Input
                  id={`${prefixoId}-dep-nome-${index}`}
                  placeholder="Nome completo"
                  {...register(`dependentes.${index}.nome` as Path<T>)}
                />
                {itemErro?.nome?.message && <p className="text-xs text-destructive">{itemErro.nome.message}</p>}
              </div>

              <div className="grid gap-1">
                <Label htmlFor={`${prefixoId}-dep-nasc-${index}`} className="text-xs">
                  Data de nascimento
                </Label>
                <Input
                  id={`${prefixoId}-dep-nasc-${index}`}
                  type="date"
                  {...register(`dependentes.${index}.nascimento` as Path<T>)}
                />
                {itemErro?.nascimento?.message && <p className="text-xs text-destructive">{itemErro.nascimento.message}</p>}
              </div>

              <div className="grid gap-1">
                <Label htmlFor={`${prefixoId}-dep-cpf-${index}`} className="text-xs">
                  CPF
                </Label>
                <Input
                  id={`${prefixoId}-dep-cpf-${index}`}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  {...register(`dependentes.${index}.cpf` as Path<T>)}
                />
                {itemErro?.cpf?.message && <p className="text-xs text-destructive">{itemErro.cpf.message}</p>}
              </div>

              <div className="grid gap-1">
                <Label htmlFor={`${prefixoId}-dep-par-${index}`} className="text-xs">
                  Parentesco
                </Label>
                <select
                  id={`${prefixoId}-dep-par-${index}`}
                  className={sel}
                  {...register(`dependentes.${index}.parentesco` as Path<T>)}
                >
                  <option value="">Selecione…</option>
                  {PARENTESCOS_DEPENDENTE.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                {itemErro?.parentesco?.message && <p className="text-xs text-destructive">{itemErro.parentesco.message}</p>}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 text-destructive hover:text-destructive"
                title="Remover dependente"
                aria-label={`Remover dependente ${index + 1}`}
                disabled={fields.length <= 1}
                onClick={() => remove(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
