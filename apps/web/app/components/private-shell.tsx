'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { apiFetch, clearSession } from '../lib/api';

export function PrivateShell({
  children,
  title,
  description,
  action,
}: {
  children: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const router = useRouter();

  async function logout() {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      clearSession();
      router.replace('/login');
    }
  }

  return (
    <div className="private-page">
      <header className="private-header">
        <Link className="brand-mark brand-mark--private" href="/app/empresa">
          <span className="brand-mark__symbol">G</span>
          <span>
            <strong>Gestor SG-SST</strong>
            <small>Gestión empresarial</small>
          </span>
        </Link>
        <nav aria-label="Navegación principal">
          <Link href="/app/empresa">Empresa</Link>
          <Link href="/app/empleados">Empleados</Link>
          <Link href="/app/normativa">Normativa</Link>
          <Link href="/app/auditorias">Auditorías</Link>
          <button onClick={logout} type="button">Cerrar sesión</button>
        </nav>
      </header>
      <main className="private-main">
        <div className="page-heading">
          <div>
            <p className="page-eyebrow">Gestión empresarial</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {action}
        </div>
        {children}
      </main>
    </div>
  );
}
