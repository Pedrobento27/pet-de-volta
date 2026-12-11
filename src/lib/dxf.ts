// DXF R12 (AC1009) para EzCAD: só POLYLINE fechadas, CIRCLE e TEXT, em milímetros, Y para cima.
// Camadas: QR (gravar, com hachura no EzCAD), CONTORNO (referência do blank de 30 mm), REFERENCIA (código da tag).

export type QrMatrix = { size: number; get: (row: number, col: number) => boolean };
export type DxfTag = { code: string; qr: QrMatrix; cx: number; cy: number };

const f = (n: number) => (Math.round(n * 1000) / 1000).toString();

function rect(out: string[], layer: string, x1: number, y1: number, x2: number, y2: number) {
  out.push('0', 'POLYLINE', '8', layer, '66', '1', '70', '1', '10', '0', '20', '0', '30', '0');
  for (const [x, y] of [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]) {
    out.push('0', 'VERTEX', '8', layer, '10', f(x), '20', f(y), '30', '0');
  }
  out.push('0', 'SEQEND', '8', layer);
}

/**
 * Gera o DXF de um lote. cx/cy são o centro de cada tag no sistema do SVG (Y para baixo);
 * aqui o Y é invertido para o DXF, então a imagem não sai espelhada.
 */
export function batchDxf(tags: DxfTag[], opts: { width: number; height: number; qrSize: number; tagDiameter: number }) {
  const { height, qrSize, tagDiameter } = opts;
  const out: string[] = [];
  out.push('0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSBASE', '10', '0', '20', '0', '30', '0',
    '9', '$EXTMIN', '10', '0', '20', '0', '30', '0', '9', '$EXTMAX', '10', f(opts.width), '20', f(height), '30', '0', '0', 'ENDSEC');
  out.push('0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '3');
  for (const [name, color] of [['QR', 7], ['CONTORNO', 1], ['REFERENCIA', 5]] as const) {
    out.push('0', 'LAYER', '2', name, '70', '0', '62', String(color), '6', 'CONTINUOUS');
  }
  out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

  for (const t of tags) {
    const n = t.qr.size;
    const m = qrSize / n;
    const left = t.cx - qrSize / 2;
    const top = t.cy - qrSize / 2; // no sistema do SVG
    // Junta módulos escuros vizinhos da mesma linha em um retângulo (menos objetos, hachura limpa).
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!t.qr.get(r, c)) { c++; continue; }
        const start = c;
        while (c < n && t.qr.get(r, c)) c++;
        const x1 = left + start * m, x2 = left + c * m;
        const y1 = height - (top + (r + 1) * m), y2 = height - (top + r * m);
        rect(out, 'QR', x1, y1, x2, y2);
      }
    }
    out.push('0', 'CIRCLE', '8', 'CONTORNO', '10', f(t.cx), '20', f(height - t.cy), '30', '0', '40', f(tagDiameter / 2));
    out.push('0', 'TEXT', '8', 'REFERENCIA', '10', f(t.cx), '20', f(height - (t.cy + tagDiameter / 2 + 4.5)), '30', '0',
      '40', '2.5', '1', t.code, '72', '1', '11', f(t.cx), '21', f(height - (t.cy + tagDiameter / 2 + 4.5)), '31', '0');
  }
  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\r\n') + '\r\n';
}
