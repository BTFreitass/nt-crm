export type EtiquetaDef = {
  id: string;
  label: string;
  classe: string;
};

export const ETIQUETAS_DISPONIVEIS: EtiquetaDef[] = [
  { id: "FGTS Alto", label: "FGTS Alto", classe: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300" },
  { id: "Urgente", label: "Urgente 🔥", classe: "bg-red-500/15 text-red-700 border-red-500/30 dark:text-red-300" },
  { id: "Indicação", label: "Indicação", classe: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300" },
  { id: "Investidor", label: "Investidor", classe: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300" },
  { id: "Consórcio", label: "Consórcio", classe: "bg-purple-500/15 text-purple-700 border-purple-500/30 dark:text-purple-300" },
  { id: "Ágio", label: "Ágio", classe: "bg-orange-500/15 text-orange-700 border-orange-500/30 dark:text-orange-300" },
  { id: "VIP", label: "VIP ⭐", classe: "bg-yellow-500/15 text-yellow-800 border-yellow-500/30 dark:text-yellow-300" },
];

export function classeEtiqueta(nome: string): string {
  return (
    ETIQUETAS_DISPONIVEIS.find((e) => e.id.toLowerCase() === nome.toLowerCase())?.classe ??
    "bg-muted text-foreground border-border"
  );
}
