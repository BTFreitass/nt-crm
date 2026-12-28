"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Compass, LayoutGrid, LogOut, Monitor, Moon, Shield, Smartphone, Sun, UserRound } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { sairAction } from "@/app/actions/shell";
import { PAINEIS } from "@/lib/paineis";
import { EVENTO_ABRIR_TOUR } from "@/lib/tour-sistema";
import { iniciais } from "@/lib/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function MenuUsuario({
  nome,
  email,
  perfilAtual,
  perfis,
  superAdmin = false,
}: {
  nome: string;
  email: string;
  perfilAtual: Perfil;
  perfis: Perfil[];
  superAdmin?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Menu do usuário">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary text-xs text-primary-foreground">{iniciais(nome)}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium">{nome}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`${PAINEIS[perfilAtual].rota}/meus-dados`}>
            <UserRound /> Meus dados
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_TOUR))}>
          <Compass /> Tour pelo sistema (guia)
        </DropdownMenuItem>
        {(perfilAtual === "CORRETOR" || perfilAtual === "GESTOR") && (
          <DropdownMenuItem asChild>
            <Link href={`${PAINEIS[perfilAtual].rota}/meu-cartao`}>
              <Smartphone /> Meu Cartão Digital (Bio / NFC)
            </Link>
          </DropdownMenuItem>
        )}
        {perfis.length > 1 && (
          <DropdownMenuItem asChild>
            <Link href="/escolher-painel">
              <LayoutGrid /> Trocar de painel
            </Link>
          </DropdownMenuItem>
        )}
        {superAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/super-admin">
              <Shield /> Super-Admin (SaaS)
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Tema</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">
            <Sun /> Claro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon /> Escuro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor /> Automático
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void sairAction()}>
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
