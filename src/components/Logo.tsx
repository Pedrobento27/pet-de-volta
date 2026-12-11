import Link from 'next/link';
import Image from 'next/image';

export function PawIcon({ size = 32 }: { size?: number }) {
  return <Image src="/logo-mark.png" alt="" width={size} height={size} aria-hidden="true" priority />;
}

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Pet de Volta, página inicial">
      <PawIcon />
      <span>Pet de Volta</span>
    </Link>
  );
}
