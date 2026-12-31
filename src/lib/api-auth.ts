import "server-only";
import { NextResponse } from "next/server";
import type { Perfil } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import type { Contexto } from "@/lib/scope";

const ORDEM_ABRANGENCIA: Perfil[] = [
  "GESTOR",
  "COORDENADOR",
  "IMOBILIARIA",
  "CORRESPONDENTE",
  "CONSORCIO",
  "CORRETOR",
  "PDV",
  "CLIENTE",
];

type SessaoApiOk = {
  ok: true;
  ctx: Contexto;
  user: NonNullable<Awaited<ReturnType<typeof auth>>>["user"];
};

type SessaoApiErro = {
  ok: false;
  response: NextResponse;
};

/**
 * Verificador único de sessão para rotas de API/exportação (SEG-04 e SEG-09).
 * - Exige sessão válida no banco (via `auth()`, que valida ativo + empresa + versaoSessao + perfis).
 * - Recusa requisições quando `deveTrocarSenha` está pendente.
 * - Resolve o perfil efetivo e devolve um `Contexto` pronto para `escopoLead`/`escopoPreCadastro`.
 */
export async function exigirSessaoApi(
  perfisPermitidos?: Perfil[],
  mensagemPermissao = "Sem permissão para esta operação.",
): Promise<SessaoApiOk | SessaoApiErro> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.empresaId) {
    return {
      ok: false,
      response: NextResponse.json({ erro: "Não autenticado." }, { status: 401 }),
    };
  }

  if (user.deveTrocarSenha) {
    return {
      ok: false,
      response: NextResponse.json(
        { erro: "Troca de senha obrigatória pendente. Atualize sua senha antes de continuar." },
        { status: 403 },
      ),
    };
  }

  const ehSuperAdmin = Boolean(user.superAdmin);
  const perfisUsuario = user.perfis ?? [];
  const candidatos = perfisPermitidos?.length ? perfisPermitidos : ORDEM_ABRANGENCIA;

  let perfilEfetivo: Perfil | null = null;
  if (ehSuperAdmin) {
    perfilEfetivo = candidatos.includes("GESTOR") ? "GESTOR" : candidatos[0];
  } else {
    for (const p of ORDEM_ABRANGENCIA) {
      if (candidatos.includes(p) && perfisUsuario.includes(p)) {
        perfilEfetivo = p;
        break;
      }
    }
  }

  if (!perfilEfetivo) {
    return {
      ok: false,
      response: NextResponse.json({ erro: mensagemPermissao }, { status: 403 }),
    };
  }

  const ctx: Contexto = {
    usuarioId: user.id,
    empresaId: user.empresaId,
    perfil: perfilEfetivo,
    imobiliariaId: user.imobiliariaId ?? null,
    correspondenteId: user.correspondenteId ?? null,
    superAdmin: ehSuperAdmin,
  };

  return { ok: true, ctx, user };
}
