/**
 * Construtor leve e puro de arquivos .ZIP (PKZIP Store com CRC-32) sem dependências externas.
 * Ideal para compactar PDFs e imagens já comprimidos (JPG/PNG) em memória no Node.js.
 */

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = TABELA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function criarZipBuffer(arquivos: Array<{ nome: string; dados: Buffer }>): Buffer {
  const partesLocais: Buffer[] = [];
  const partesCentrais: Buffer[] = [];
  let offset = 0;

  for (const arq of arquivos) {
    const nomeBytes = Buffer.from(arq.nome, "utf8");
    const dados = arq.dados;
    const crc = crc32(dados);
    const tamanho = dados.length;

    const cabecalhoLocal = Buffer.alloc(30 + nomeBytes.length);
    cabecalhoLocal.writeUInt32LE(0x04034b50, 0); // local file header signature
    cabecalhoLocal.writeUInt16LE(20, 4); // version needed
    cabecalhoLocal.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    cabecalhoLocal.writeUInt16LE(0, 8); // compression method: store
    cabecalhoLocal.writeUInt16LE(0, 10); // mod time
    cabecalhoLocal.writeUInt16LE(0, 12); // mod date
    cabecalhoLocal.writeUInt32LE(crc, 14);
    cabecalhoLocal.writeUInt32LE(tamanho, 18);
    cabecalhoLocal.writeUInt32LE(tamanho, 22);
    cabecalhoLocal.writeUInt16LE(nomeBytes.length, 26);
    cabecalhoLocal.writeUInt16LE(0, 28);
    nomeBytes.copy(cabecalhoLocal, 30);

    partesLocais.push(cabecalhoLocal, dados);

    const cabecalhoCentral = Buffer.alloc(46 + nomeBytes.length);
    cabecalhoCentral.writeUInt32LE(0x02014b50, 0); // central dir header signature
    cabecalhoCentral.writeUInt16LE(20, 4); // version made by
    cabecalhoCentral.writeUInt16LE(20, 6); // version needed
    cabecalhoCentral.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cabecalhoCentral.writeUInt16LE(0, 10); // compression: store
    cabecalhoCentral.writeUInt16LE(0, 12);
    cabecalhoCentral.writeUInt16LE(0, 14);
    cabecalhoCentral.writeUInt32LE(crc, 16);
    cabecalhoCentral.writeUInt32LE(tamanho, 20);
    cabecalhoCentral.writeUInt32LE(tamanho, 24);
    cabecalhoCentral.writeUInt16LE(nomeBytes.length, 28);
    cabecalhoCentral.writeUInt16LE(0, 30);
    cabecalhoCentral.writeUInt16LE(0, 32);
    cabecalhoCentral.writeUInt16LE(0, 34);
    cabecalhoCentral.writeUInt16LE(0, 36);
    cabecalhoCentral.writeUInt32LE(0, 38);
    cabecalhoCentral.writeUInt32LE(offset, 42);
    nomeBytes.copy(cabecalhoCentral, 46);

    partesCentrais.push(cabecalhoCentral);
    offset += cabecalhoLocal.length + dados.length;
  }

  const centralBuffer = Buffer.concat(partesCentrais);
  const fimCentral = Buffer.alloc(22);
  fimCentral.writeUInt32LE(0x06054b50, 0); // end of central dir signature
  fimCentral.writeUInt16LE(0, 4);
  fimCentral.writeUInt16LE(0, 6);
  fimCentral.writeUInt16LE(arquivos.length, 8);
  fimCentral.writeUInt16LE(arquivos.length, 10);
  fimCentral.writeUInt32LE(centralBuffer.length, 12);
  fimCentral.writeUInt32LE(offset, 16);
  fimCentral.writeUInt16LE(0, 20);

  return Buffer.concat([...partesLocais, centralBuffer, fimCentral]);
}
