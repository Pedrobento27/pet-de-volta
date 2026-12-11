import { ImageResponse } from 'next/og';

export const alt = 'Pet de Volta — Seu pet nunca anda sozinho';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Prévia de compartilhamento (WhatsApp, Instagram, Facebook): gerada no build com as cores da marca.
export default function OpengraphImage() {
  const paw = (s: number) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: s * 0.12 }}>
        <div style={{ width: s * 0.22, height: s * 0.26, borderRadius: 999, background: '#2DD4A8', marginTop: s * 0.12 }} />
        <div style={{ width: s * 0.22, height: s * 0.26, borderRadius: 999, background: '#2DD4A8' }} />
        <div style={{ width: s * 0.22, height: s * 0.26, borderRadius: 999, background: '#2DD4A8' }} />
        <div style={{ width: s * 0.22, height: s * 0.26, borderRadius: 999, background: '#2DD4A8', marginTop: s * 0.12 }} />
      </div>
      <div style={{ width: s * 0.62, height: s * 0.5, borderRadius: 999, background: '#2DD4A8', marginTop: s * 0.06 }} />
    </div>
  );

  // Padrão determinístico que lembra um QR code (decorativo).
  const cells: boolean[] = [];
  let seed = 7;
  for (let i = 0; i < 121; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    cells.push(seed / 233280 > 0.5);
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 90px', background: 'linear-gradient(135deg, #3D34B5 0%, #15123F 100%)', fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 640 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            {paw(56)}
            <div style={{ fontSize: 40, fontWeight: 800, color: '#FFFFFF' }}>Pet de Volta</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 40, fontSize: 76, fontWeight: 800, lineHeight: 1.05, color: '#FFFFFF' }}>
            <span>Seu pet nunca</span>
            <span style={{ color: '#2DD4A8' }}>anda sozinho.</span>
          </div>
          <div style={{ marginTop: 32, fontSize: 30, color: '#D9D7F5', lineHeight: 1.4 }}>
            Tag com QR code gravada a laser. Quem encontrar te chama no WhatsApp, com a localização.
          </div>
        </div>

        <div
          style={{
            width: 330, height: 330, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'linear-gradient(145deg, #F4F4F8 0%, #B9BCC8 100%)', boxShadow: '0 30px 60px rgba(0,0,0,0.35)',
            border: '10px solid #E2E3EA',
          }}
        >
          <div style={{ width: 176, height: 176, display: 'flex', flexWrap: 'wrap', background: '#FFFFFF', padding: 8 }}>
            {cells.map((on, i) => {
              const r = Math.floor(i / 11), c = i % 11;
              const finder = (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
              return <div key={i} style={{ width: 14.5, height: 14.5, background: finder || on ? '#15123F' : '#FFFFFF' }} />;
            })}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
