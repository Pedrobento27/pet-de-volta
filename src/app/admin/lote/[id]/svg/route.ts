import { NextResponse, type NextRequest } from 'next/server';
import QRCode from 'qrcode';
import { createClient } from '@/lib/supabase/server';
import { tagUrl } from '@/lib/tag';

export const dynamic = 'force-dynamic';

// Medidas em milímetros
const COLS = 5;
const CELL_W = 36;
const CELL_H = 42;
const MARGIN = 10;
const TAG_DIAMETER = 30;
const QR_SIZE = 19; // cabe dentro de um círculo de 30 mm com folga

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse('Faça login', { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'admin') return new NextResponse('Acesso restrito', { status: 403 });

  const [{ data: batch }, { data: tags }] = await Promise.all([
    supabase.from('tag_batches').select('name').eq('id', id).maybeSingle(),
    supabase.from('tags').select('code').eq('batch_id', id).order('code'),
  ]);
  if (!batch || !tags) return new NextResponse('Lote não encontrado', { status: 404 });

  const slug = batch.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();

  if (request.nextUrl.searchParams.get('formato') === 'csv') {
    const csv = ['codigo,url', ...tags.map((t) => `${t.code},${tagUrl(t.code)}`)].join('\n');
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="pet-de-volta-${slug}.csv"`,
      },
    });
  }

  const rows = Math.ceil(tags.length / COLS);
  const width = MARGIN * 2 + COLS * CELL_W;
  const height = MARGIN * 2 + rows * CELL_H;

  const cells: string[] = [];
  for (let i = 0; i < tags.length; i++) {
    const code = tags[i].code;
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const cx = MARGIN + col * CELL_W + CELL_W / 2;
    const cy = MARGIN + row * CELL_H + TAG_DIAMETER / 2 + 2;

    const qr = await QRCode.toString(tagUrl(code), {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 0,
      color: { dark: '#000000', light: '#0000' },
    });
    const nested = qr
      .replace(/<\?xml[^>]*>/, '')
      .replace('<svg ', `<svg x="${(cx - QR_SIZE / 2).toFixed(2)}" y="${(cy - QR_SIZE / 2).toFixed(2)}" width="${QR_SIZE}" height="${QR_SIZE}" `);

    cells.push(
      `<g id="${code}">` +
        `<circle cx="${cx}" cy="${cy}" r="${TAG_DIAMETER / 2}" fill="none" stroke="#FF0000" stroke-width="0.1"/>` +
        nested +
        `<text x="${cx}" y="${cy + TAG_DIAMETER / 2 + 4.5}" font-family="Arial, Helvetica, sans-serif" font-size="3" text-anchor="middle" fill="#0000FF">${code}</text>` +
        `</g>`,
    );
  }

  const svg =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">` +
    `<title>Pet de Volta — ${batch.name} (${tags.length} tags)</title>` +
    cells.join('') +
    `</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="pet-de-volta-${slug}.svg"`,
    },
  });
}
