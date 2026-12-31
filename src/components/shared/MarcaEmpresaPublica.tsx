import type { ReactNode } from "react";
import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

type MarcaEmpresaPublicaProps = {
  nome: string;
  logoUrl?: string | null;
  corPrimaria?: string | null;
  subtitulo: string;
  maxWidthClass?: string;
  acoes?: ReactNode;
  noPrint?: boolean;
};

/**
 * Cabeçalho white-label padronizado para todas as páginas públicas voltadas ao cliente final
 * (Vitrine, Anuncie, Envio de Documentos, Assinatura Eletrônica). Exibe a logo e a cor da
 * imobiliária/incorporadora sem vazar a marca interna do CRM (VIS-08 / VIS-09).
 */
export function MarcaEmpresaPublica({
  nome,
  logoUrl,
  corPrimaria,
  subtitulo,
  maxWidthClass = "max-w-4xl",
  acoes,
  noPrint = false,
}: MarcaEmpresaPublicaProps) {
  const inicial = nome.trim().slice(0, 2).toUpperCase() || "IM";

  return (
    <header
      className={cn(
        "border-b bg-[#0b0c10] text-white",
        noPrint && "no-print",
      )}
      style={corPrimaria ? { borderBottomColor: corPrimaria } : undefined}
    >
      <div className={cn("mx-auto flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2.5", maxWidthClass)}>
        <div className="flex min-w-0 items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={nome}
              className="h-9 max-w-28 shrink-0 rounded bg-white/95 object-contain px-2 py-1"
            />
          ) : (
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold shadow-sm"
              style={{ backgroundColor: corPrimaria || "var(--primary)", color: "var(--primary-foreground, #ffffff)" }}
              aria-hidden="true"
            >
              {inicial.length >= 2 ? inicial : <Building2 className="size-4" />}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">{nome}</p>
            <p className="truncate text-[11px] text-zinc-400">{subtitulo}</p>
          </div>
        </div>
        {acoes && <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div>}
      </div>
    </header>
  );
}
