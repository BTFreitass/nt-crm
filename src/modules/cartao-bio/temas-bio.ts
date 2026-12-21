export type TemaBioId =
  | "noite"
  | "areia"
  | "oceano"
  | "neon"
  | "floresta"
  | "claro"
  | "sol"
  | "brutal"
  | "rosa"
  | "aurora"
  | "luxo"
  | "menta";

export type TemaBioConfig = {
  id: TemaBioId;
  label: string;
  bgCss: string;
  bg1: string;
  text: string;
  muted: string;
  accent: string;
  btnBg: string;
  btnText: string;
  cardBg: string;
};

/** 12 temas prontos inspirados diretamente no projeto meuslinks-bio (Site bio insta e nfc). */
export const TEMAS_BIO: TemaBioConfig[] = [
  {
    id: "noite",
    label: "Noite",
    bgCss: "linear-gradient(180deg, #1b1d22, #0f1012)",
    bg1: "#1b1d22",
    text: "#f4f2ee",
    muted: "#a9a6a0",
    accent: "#ffcc4d",
    btnBg: "#2a2d34",
    btnText: "#f4f2ee",
    cardBg: "rgba(255,255,255,0.06)",
  },
  {
    id: "luxo",
    label: "Luxo",
    bgCss: "linear-gradient(180deg, #0d0d0d, #1a1a1a)",
    bg1: "#0d0d0d",
    text: "#f3e6c4",
    muted: "#b9a97f",
    accent: "#d4af37",
    btnBg: "#d4af37",
    btnText: "#0d0d0d",
    cardBg: "rgba(212,175,55,0.08)",
  },
  {
    id: "oceano",
    label: "Oceano",
    bgCss: "linear-gradient(180deg, #0f5a7a, #06263a)",
    bg1: "#0f5a7a",
    text: "#ecf8fb",
    muted: "#9fd0dc",
    accent: "#7fe3f2",
    btnBg: "rgba(255,255,255,0.16)",
    btnText: "#ecf8fb",
    cardBg: "rgba(255,255,255,0.08)",
  },
  {
    id: "areia",
    label: "Areia",
    bgCss: "linear-gradient(180deg, #efe6d8, #f8f2e8)",
    bg1: "#efe6d8",
    text: "#2b2117",
    muted: "#7a6a58",
    accent: "#c0572b",
    btnBg: "#fffaf2",
    btnText: "#2b2117",
    cardBg: "rgba(255,255,255,0.75)",
  },
  {
    id: "floresta",
    label: "Floresta",
    bgCss: "linear-gradient(180deg, #1f3226, #2c4433)",
    bg1: "#1f3226",
    text: "#eef3e8",
    muted: "#a9bba5",
    accent: "#f2c14e",
    btnBg: "#e9efe0",
    btnText: "#1b2a20",
    cardBg: "rgba(255,255,255,0.08)",
  },
  {
    id: "claro",
    label: "Claro",
    bgCss: "linear-gradient(180deg, #f4f4f2, #ffffff)",
    bg1: "#f4f4f2",
    text: "#161616",
    muted: "#6b6b6b",
    accent: "#e3261c",
    btnBg: "#161616",
    btnText: "#ffffff",
    cardBg: "rgba(0,0,0,0.04)",
  },
  {
    id: "neon",
    label: "Neon",
    bgCss: "linear-gradient(180deg, #2a0f48, #0b0614)",
    bg1: "#2a0f48",
    text: "#f6edff",
    muted: "#bba5d6",
    accent: "#c26bff",
    btnBg: "#c26bff",
    btnText: "#12061f",
    cardBg: "rgba(194,107,255,0.12)",
  },
  {
    id: "sol",
    label: "Pôr do sol",
    bgCss: "linear-gradient(160deg, #ff7e5f, #feb47b)",
    bg1: "#ff7e5f",
    text: "#2a1408",
    muted: "#5c3420",
    accent: "#ffffff",
    btnBg: "#ffffff",
    btnText: "#2a1408",
    cardBg: "rgba(255,255,255,0.45)",
  },
  {
    id: "brutal",
    label: "Brutal",
    bgCss: "linear-gradient(180deg, #fde047, #facc15)",
    bg1: "#fde047",
    text: "#111111",
    muted: "#333333",
    accent: "#ff5c8a",
    btnBg: "#ffffff",
    btnText: "#111111",
    cardBg: "rgba(255,255,255,0.85)",
  },
  {
    id: "rosa",
    label: "Rosa",
    bgCss: "linear-gradient(180deg, #ffd1dc, #fff0f4)",
    bg1: "#ffd1dc",
    text: "#4a1d2b",
    muted: "#8a5566",
    accent: "#e75480",
    btnBg: "#e75480",
    btnText: "#ffffff",
    cardBg: "rgba(255,255,255,0.7)",
  },
  {
    id: "aurora",
    label: "Aurora",
    bgCss: "linear-gradient(135deg, #12c2e9, #c471ed)",
    bg1: "#12c2e9",
    text: "#ffffff",
    muted: "#f1e6ff",
    accent: "#fff36b",
    btnBg: "rgba(255,255,255,0.22)",
    btnText: "#ffffff",
    cardBg: "rgba(255,255,255,0.14)",
  },
  {
    id: "menta",
    label: "Menta",
    bgCss: "linear-gradient(180deg, #e6f7f1, #ffffff)",
    bg1: "#e6f7f1",
    text: "#0f3d2e",
    muted: "#4d7a6b",
    accent: "#ff8a5b",
    btnBg: "#0f3d2e",
    btnText: "#e6f7f1",
    cardBg: "rgba(15,61,46,0.06)",
  },
];

export function obterTemaBio(id: string): TemaBioConfig {
  return TEMAS_BIO.find((t) => t.id === id) ?? TEMAS_BIO[0];
}

export type LinkBioItem = {
  titulo: string;
  url: string;
  destaque?: boolean;
};
