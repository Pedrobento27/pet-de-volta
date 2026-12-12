import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Inter, Bricolage_Grotesque } from 'next/font/google';
import Header from '@/components/Header';
import { Logo } from '@/components/Logo';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
// Fonte de títulos da marca: Bricolage Grotesque. Usa a variável --font-poppins, que o CSS global já aplica nos títulos.
const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-poppins', display: 'swap' });

export const metadata: Metadata = {
  title: 'Pet de Volta — Seu pet nunca anda sozinho',
  description:
    'Tag de metal gravada a laser com QR code. Quem encontrar seu pet escaneia e te chama no WhatsApp com a localização, sem aplicativo.',
  metadataBase: new URL('https://petdevolta.app'),
  openGraph: {
    title: 'Pet de Volta — Seu pet nunca anda sozinho',
    description: 'Tag com QR code gravada a laser. Quem encontrar seu pet te chama no WhatsApp, com a localização. Sem aplicativo.',
    siteName: 'Pet de Volta',
    locale: 'pt_BR',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#3D34B5',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${display.variable}`}>
      <body>
        <Header />
        <main>{children}</main>
        <footer className="footer">
          <div className="container footer-grid">
            <div>
              <div className="footer-logo"><Logo /></div>
              <p>Tecnologia simples para levar pets perdidos de volta para casa.</p>
            </div>
            <div>
              <h4>Produto</h4>
              <Link href="/#como-funciona">Como funciona</Link>
              <Link href="/#planos">Kits e preços</Link>
              <Link href="/#faq">Dúvidas</Link>
            </div>
            <div>
              <h4>Conta</h4>
              <Link href="/ativar">Ativar tag</Link>
              <Link href="/painel">Minha conta</Link>
            </div>
          </div>
          <div className="container footer-bottom">
            <span>© {new Date().getFullYear()} Pet de Volta · Belo Horizonte, MG</span>
            <span>Seu pet nunca anda sozinho.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
