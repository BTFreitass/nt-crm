CREATE TABLE IF NOT EXISTS "CartaoBio" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "usuarioId" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "subtitulo" TEXT,
  "creci" TEXT,
  "bio" TEXT,
  "avatarDataUrl" TEXT,
  "whatsapp" TEXT,
  "instagram" TEXT,
  "email" TEXT,
  "tema" TEXT NOT NULL DEFAULT 'noite',
  "estiloBotao" TEXT NOT NULL DEFAULT 'fill',
  "formatoBotao" TEXT NOT NULL DEFAULT 'pill',
  "links" JSONB,
  "mostrarFormularioLead" BOOLEAN NOT NULL DEFAULT true,
  "mostrarVitrine" BOOLEAN NOT NULL DEFAULT true,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "visualizacoes" INTEGER NOT NULL DEFAULT 0,
  "cliques" INTEGER NOT NULL DEFAULT 0,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CartaoBio_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CartaoBio_usuarioId_key" ON "CartaoBio"("usuarioId");
CREATE UNIQUE INDEX IF NOT EXISTS "CartaoBio_slug_key" ON "CartaoBio"("slug");
CREATE INDEX IF NOT EXISTS "CartaoBio_empresaId_idx" ON "CartaoBio"("empresaId");
