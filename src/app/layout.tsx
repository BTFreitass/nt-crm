import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/shared/Providers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "NT CRM", template: "%s · NT CRM" },
  description: "CRM imobiliário: leads, vendas, crédito e pós-venda em um só lugar.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/brand/pwa-icon.svg",
    apple: "/brand/pwa-icon.svg",
  },
  appleWebApp: {
    capable: true,
    title: "NT CRM",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#e3261c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full overflow-x-hidden antialiased`}>
      <body className="flex min-h-full flex-col overflow-x-hidden">
        <Providers>
          <Suspense>{children}</Suspense>
        </Providers>
      </body>
    </html>
  );
}
