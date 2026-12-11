'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isHome = pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const links = isHome
    ? [
        { href: '#como-funciona', label: 'Como funciona' },
        { href: '#beneficios', label: 'Benefícios' },
        { href: '#planos', label: 'Planos' },
        { href: '#faq', label: 'Dúvidas' },
      ]
    : [{ href: '/', label: 'Início' }];

  return (
    <header className={`header ${scrolled ? 'header-glass' : ''}`}>
      <div className="container header-inner">
        <Logo />
        <nav className="nav-desktop">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="nav-link">{l.label}</a>
          ))}
        </nav>
        <div className="nav-actions">
          <Link href="/painel" className="nav-link nav-login">Entrar</Link>
          <Link href="/ativar" className="btn btn-mint btn-sm">Ativar tag</Link>
          <button className="nav-burger" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span /><span />
          </button>
        </div>
      </div>
      <div className={`nav-mobile ${open ? 'open' : ''}`}>
        <div className="container">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>
          ))}
          <Link href="/painel">Entrar na minha conta</Link>
        </div>
      </div>
    </header>
  );
}
