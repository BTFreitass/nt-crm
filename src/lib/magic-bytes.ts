/**
 * Validação de assinatura real de arquivo (magic bytes) para impedir upload de HTML/SVG/executáveis
 * renomeados com extensão ou MIME falsificados (SEG-29).
 */
export function validarMagicBytesDocumento(
  buf: ArrayBuffer | Uint8Array,
  mimeInformado?: string | null,
): { ok: true; mimeDetectado: string } | { ok: false; erro: string } {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.length < 4) {
    return { ok: false, erro: "Arquivo vazio ou corrompido." };
  }

  // PDF: %PDF-
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { ok: true, mimeDetectado: "application/pdf" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, mimeDetectado: "image/png" };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, mimeDetectado: "image/jpeg" };
  }

  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, mimeDetectado: "image/webp" };
  }

  // HEIC / HEIF (ISO Base Media File Format): bytes 4..7 == "ftyp"
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1", "heim", "heis"].includes(brand)) {
      return { ok: true, mimeDetectado: mimeInformado === "image/heif" ? "image/heif" : "image/heic" };
    }
  }

  return {
    ok: false,
    erro: "Conteúdo do arquivo não corresponde a um PDF ou imagem válida (JPG, PNG, WEBP ou HEIC).",
  };
}
