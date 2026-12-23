import type { Metadata } from "next";
import Script from "next/script";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { normalizarPortalConfig } from "@/modules/portal/portal-config";
import { PortalLoginEmpresa } from "@/components/portal/PortalLoginEmpresa";

async function buscarEmpresaPortal(slugRaw: string) {
  const slug = slugRaw.trim().toLowerCase();
  let empresa = await prisma.empresa.findFirst({
    where: { slug: { equals: slug, mode: "insensitive" }, ativa: true },
    select: {
      id: true,
      slug: true,
      nome: true,
      logoUrl: true,
      corPrimaria: true,
      pixelMetaId: true,
      googleTagId: true,
      portalConfig: true,
      empreendimentos: {
        where: { ativo: true },
        select: { id: true, nome: true, cidade: true, uf: true },
        orderBy: { criadoEm: "desc" },
        take: 6,
      },
    },
  });

  if (!empresa && slug.includes("virtus")) {
    empresa = await prisma.empresa.findFirst({
      where: {
        ativa: true,
        OR: [
          { slug: { contains: "virtus", mode: "insensitive" } },
          { nome: { contains: "virtus", mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        slug: true,
        nome: true,
        logoUrl: true,
        corPrimaria: true,
        pixelMetaId: true,
        googleTagId: true,
        portalConfig: true,
        empreendimentos: {
          where: { ativo: true },
          select: { id: true, nome: true, cidade: true, uf: true },
          orderBy: { criadoEm: "desc" },
          take: 6,
        },
      },
    });
  }

  return empresa;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const emp = await buscarEmpresaPortal(slug);
  if (!emp) return { title: "Portal não encontrado" };
  return {
    title: `${emp.nome} · Portal de Acesso`,
    description: `Portal exclusivo de acesso ao sistema e imóveis da ${emp.nome}.`,
  };
}

export default async function PortalEmpresaLoginPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();
  const u = session?.user;
  if (u?.id) {
    if (u.superAdmin) redirect("/super-admin");
    if (u.perfilAtivo) redirect(PAINEIS[u.perfilAtivo].rota);
    if (u.perfis.length === 1) redirect(PAINEIS[u.perfis[0]].rota);
    redirect("/escolher-painel");
  }

  const empresa = await buscarEmpresaPortal(slug);
  if (!empresa) notFound();

  const ehVirtus =
    empresa.slug.toLowerCase().includes("virtus") ||
    empresa.nome.toLowerCase().includes("virtus");
  const corDestaque = ehVirtus
    ? "#CFA456"
    : empresa.corPrimaria && empresa.corPrimaria !== "#e3261c"
      ? empresa.corPrimaria
      : "#CFA456";

  const pixelId = empresa.pixelMetaId?.replace(/[^\d]/g, "") || null;
  const gtagId = empresa.googleTagId?.replace(/[^a-zA-Z0-9-]/g, "") || null;

  return (
    <>
      {pixelId && (
        <Script id="meta-pixel-portal" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`}
        </Script>
      )}
      {gtagId && gtagId.startsWith("G-") && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gtagId}`} strategy="afterInteractive" />
          <Script id="ga4-portal" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gtagId}');`}
          </Script>
        </>
      )}
      <PortalLoginEmpresa
        empresa={{
          slug: empresa.slug,
          nome: empresa.nome,
          logoUrl: empresa.logoUrl,
          corDestaque,
          ehVirtus,
          portalConfig: normalizarPortalConfig(empresa.portalConfig),
          empreendimentos: empresa.empreendimentos.map((e) => ({
            id: e.id,
            nome: e.nome,
            cidade: e.cidade,
            uf: e.uf,
            tipo: null,
          })),
        }}
      />
    </>
  );
}
