import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Inter, Poppins } from 'next/font/google';
import { Logo } from '@/components/Logo';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-poppins', display: 'swap' });

export const metadata: Metadata = {
  title: 'Pet de Volta — Seu pet nunca anda sozinho',
  description:
    'Tag de metal gravada a laser com QR code. Quem encontrar seu pet escaneia e você é avisado na hora, sem aplicativo.',
  metadataBase: new URL('https://petdevolta.app'),
};

export const viewport: Viewport = {
  themeColor: '#3D34B5',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${poppins.variable}`}>
      <body>
        <header className="header">
          <div className="container">
            <Logo />
            <nav className="nav">
              <Link href="/ativar">Ativar tag</Link>
              <Link href="/painel">Minha conta</Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="footer">
          <div className="container row space-between">
            <span>© {new Date().getFullYear()} Pet de Volta · Belo Horizonte, MG</span>
            <span>Seu pet nunca anda sozinho.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
