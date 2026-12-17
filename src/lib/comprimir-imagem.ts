"use client";

const LIMITE_BYTES = 3.5 * 1024 * 1024; // 3,5 MB (abaixo do limite de 4 MB do servidor)
const LIMIAR_COMPRIMIR = 1.2 * 1024 * 1024; // comprime imagens acima de 1,2 MB
const MAX_LADO_PX = 1800;

function carregarImagem(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem."));
    };
    img.src = url;
  });
}

function canvasParaBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", qualidade));
}

/**
 * Prepara um arquivo para upload seguro no navegador:
 * - Se for foto/imagem grande (comum em câmeras de celular), redimensiona e comprime automaticamente
 *   para JPEG nítido (< 1 MB), evitando o erro 413 ("An unexpected response was received from the server").
 * - Se continuar acima de 3,5 MB (ex.: PDF muito grande), retorna mensagem amigável antes de enviar.
 */
export async function prepararArquivoUpload(
  arquivo: File,
): Promise<{ ok: true; arquivo: File; comprimido: boolean } | { ok: false; erro: string }> {
  if (!arquivo || arquivo.size === 0) {
    return { ok: false, erro: "Escolha um arquivo válido antes de enviar." };
  }

  const ehImagem = /^image\/(jpeg|jpg|png|webp)$/i.test(arquivo.type) || /\.(jpe?g|png|webp)$/i.test(arquivo.name);

  if (ehImagem && arquivo.size > LIMIAR_COMPRIMIR) {
    try {
      const img = await carregarImagem(arquivo);
      const escala = Math.min(1, MAX_LADO_PX / Math.max(img.width, img.height));
      const largura = Math.max(1, Math.round(img.width * escala));
      const altura = Math.max(1, Math.round(img.height * escala));

      const canvas = document.createElement("canvas");
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, largura, altura);
        ctx.drawImage(img, 0, 0, largura, altura);

        let blob = await canvasParaBlob(canvas, 0.82);
        if (blob && blob.size > LIMITE_BYTES) {
          blob = await canvasParaBlob(canvas, 0.65);
        }
        if (blob && blob.size > 0 && blob.size < arquivo.size) {
          const nomeBase = arquivo.name.replace(/\.[^.]+$/, "");
          const novoArquivo = new File([blob], `${nomeBase}.jpg`, { type: "image/jpeg" });
          if (novoArquivo.size <= LIMITE_BYTES) {
            return { ok: true, arquivo: novoArquivo, comprimido: true };
          }
        }
      }
    } catch {
      // Se o navegador não conseguir decodificar (ex.: HEIC), cai na validação de tamanho abaixo
    }
  }

  if (arquivo.size > LIMITE_BYTES) {
    const mb = (arquivo.size / 1024 / 1024).toFixed(1).replace(".", ",");
    return {
      ok: false,
      erro: `Este arquivo tem ${mb} MB e ultrapassa o limite de 3,5 MB. Reduza o tamanho do PDF ou envie a foto em menor resolução.`,
    };
  }

  return { ok: true, arquivo, comprimido: false };
}
