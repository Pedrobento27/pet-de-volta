import Link from 'next/link';

export function PawIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#3D34B5" />
      <ellipse cx="16" cy="20" rx="6" ry="5" fill="#2DD4A8" />
      <circle cx="9.5" cy="13" r="2.4" fill="#2DD4A8" />
      <circle cx="13.5" cy="9.5" r="2.4" fill="#2DD4A8" />
      <circle cx="18.5" cy="9.5" r="2.4" fill="#2DD4A8" />
      <circle cx="22.5" cy="13" r="2.4" fill="#2DD4A8" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Pet de Volta, página inicial">
      <PawIcon />
      <span>Pet de Volta</span>
    </Link>
  );
}
