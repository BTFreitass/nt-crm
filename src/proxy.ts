import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { perfilDaRota } from "@/lib/paineis";

const { auth } = NextAuth(authConfig);

/**
 * Checagem otimista: painel exige login e o perfil correspondente.
 * A verificação definitiva acontece em exigirContexto() em cada página/action.
 */
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const perfil = perfilDaRota(pathname);
  if (!perfil) return NextResponse.next();

  const user = req.auth?.user;
  if (!user?.id) {
    const url = new URL("/login", req.nextUrl);
    url.searchParams.set("voltar", pathname);
    return NextResponse.redirect(url);
  }
  const temAcesso = Boolean(user.superAdmin) || Boolean(user.perfis?.includes(perfil));
  if (!temAcesso) {
    return NextResponse.redirect(new URL("/escolher-painel?negado=1", req.nextUrl));
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    "/gestor/:path*",
    "/coordenador/:path*",
    "/imobiliaria/:path*",
    "/corretor/:path*",
    "/correspondente/:path*",
    "/consorcio/:path*",
    "/pdv/:path*",
    "/cliente/:path*",
  ],
};
