'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';

import { AuthShell } from '../components/auth-shell';

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface ApiError {
  code?: string;
  message?: string;
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<'error' | 'pending' | 'success'>('error');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${apiUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as ApiError & {
        accessToken?: string;
        refreshToken?: string;
      };

      if (!response.ok) {
        setMessageTone(data.code === 'ACCOUNT_PENDING' ? 'pending' : 'error');
        setMessage(data.message ?? 'No fue posible iniciar sesión.');
        return;
      }

      if (data.accessToken && data.refreshToken) {
        sessionStorage.setItem('gestor.accessToken', data.accessToken);
        sessionStorage.setItem('gestor.refreshToken', data.refreshToken);
      }
      setMessageTone('success');
      setMessage('Sesión iniciada correctamente. Tu acceso está listo.');
    } catch {
      setMessageTone('error');
      setMessage('No pudimos conectar con el servicio. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Acceso seguro"
      title="Bienvenido de nuevo"
      description="Ingresa con el correo registrado en Gestor SG-SST."
      footerText="¿Aún no tienes una cuenta?"
      footerLinkLabel="Crear cuenta"
      footerHref="/crear-cuenta"
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          <span>Correo electrónico</span>
          <input
            autoComplete="email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nombre@empresa.com"
            required
            type="email"
            value={email}
          />
        </label>

        <label>
          <span>Contraseña</span>
          <input
            autoComplete="current-password"
            minLength={8}
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Tu contraseña"
            required
            type="password"
            value={password}
          />
        </label>

        <div className="auth-form__helper">
          <span>Acceso protegido</span>
          <Link href="/crear-cuenta">¿Primera vez aquí?</Link>
        </div>

        {message ? (
          <div className={`form-message form-message--${messageTone}`} role="status">
            {message}
          </div>
        ) : null}

        <button className="primary-button" disabled={loading} type="submit">
          {loading ? 'Ingresando…' : 'Iniciar sesión'}
        </button>
      </form>
    </AuthShell>
  );
}

