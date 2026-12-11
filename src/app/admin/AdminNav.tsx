'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import s from './admin.module.css';

const ITEMS = [
  { href: '/admin', label: 'Visão geral' },
  { href: '/admin/pedidos', label: 'Pedidos', badge: 'pedidos' },
  { href: '/admin/lotes', label: 'Lotes e gravação' },
  { href: '/admin/tutores', label: 'Tutores' },
] as const;

export default function AdminNav({ pendingOrders }: { pendingOrders: number }) {
  const path = usePathname();
  return (
    <nav className={s.nav} aria-label="Seções do admin">
      {ITEMS.map((it) => {
        const active = it.href === '/admin' ? path === '/admin' : path.startsWith(it.href);
        return (
          <Link key={it.href} href={it.href} className={`${s.navLink} ${active ? s.navActive : ''}`} aria-current={active ? 'page' : undefined}>
            {it.label}
            {'badge' in it && pendingOrders > 0 ? <span className={s.count} aria-label={`${pendingOrders} para fazer`}>{pendingOrders}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
