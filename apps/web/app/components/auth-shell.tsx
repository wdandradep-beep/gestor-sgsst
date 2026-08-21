import Link from 'next/link';
import type { ReactNode } from 'react';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footerText: string;
  footerLinkLabel: string;
  footerHref: string;
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footerText,
  footerLinkLabel,
  footerHref,
}: AuthShellProps) {
  return (
    <main className="auth-page">
      <section className="auth-brand-panel" aria-label="Presentación de Gestor SG-SST">
        <Link className="brand-mark" href="/">
          <span className="brand-mark__symbol" aria-hidden="true">
            G
          </span>
          <span>
            <strong>Gestor SG-SST</strong>
            <small>Seguridad que se gestiona</small>
          </span>
        </Link>

        <div className="auth-brand-copy">
          <span className="auth-brand-copy__label">Gestión clara y confiable</span>
          <h2>Tu sistema de seguridad y salud, en un solo lugar.</h2>
          <p>
            Organiza el acceso de tu equipo y protege la información de cada empresa con
            permisos definidos.
          </p>
        </div>

        <div className="auth-brand-orbit" aria-hidden="true">
          <span className="auth-brand-orbit__ring" />
          <span className="auth-brand-orbit__core">✓</span>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <p className="auth-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="auth-description">{description}</p>
          {children}
          <p className="auth-footer">
            {footerText}{' '}
            <Link href={footerHref}>{footerLinkLabel}</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

