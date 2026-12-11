// Ilustração da tag de metal com QR (desenho, não é um QR real).
function qrCells(seed = 7) {
  const n = 21;
  const cells: [number, number][] = [];
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const inFinder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rand() > 0.52) cells.push([x, y]);
  return cells;
}

const CELLS = qrCells();

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width="7" height="7" fill="#1c1760" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#eef0f6" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="#1c1760" />
    </g>
  );
}

export default function TagVisual({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 230" role="img" aria-label="Tag de metal Pet de Volta com QR code">
      <defs>
        <radialGradient id="metal" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#d9dce6" />
          <stop offset="0.8" stopColor="#a7acbd" />
          <stop offset="1" stopColor="#868b9e" />
        </radialGradient>
        <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f7fb" />
          <stop offset="1" stopColor="#7d8296" />
        </linearGradient>
        <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="disc"><circle cx="100" cy="125" r="92" /></clipPath>
      </defs>
      <circle cx="100" cy="20" r="14" fill="none" stroke="url(#rim)" strokeWidth="6" />
      <circle cx="100" cy="125" r="96" fill="url(#rim)" />
      <circle cx="100" cy="125" r="92" fill="url(#metal)" />
      <circle cx="100" cy="44" r="6" fill="#5b6075" />
      <g transform="translate(58 72) scale(4)">
        <rect x="-1" y="-1" width="23" height="23" rx="1.5" fill="#eef0f6" />
        {CELLS.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#1c1760" />
        ))}
        <Finder x={0} y={0} />
        <Finder x={14} y={0} />
        <Finder x={0} y={14} />
      </g>
      <text x="100" y="185" textAnchor="middle" style={{ fontFamily: 'var(--font-poppins), sans-serif' }} fontWeight="700" fontSize="13" fill="#3d34b5" letterSpacing="2">
        PET DE VOLTA
      </text>
      <g clipPath="url(#disc)">
        <rect className="tag-shine" x="-80" y="20" width="60" height="220" fill="url(#shine)" transform="rotate(20 100 125)" />
      </g>
    </svg>
  );
}
