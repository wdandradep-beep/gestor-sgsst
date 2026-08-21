'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

import { AuthShell } from '../components/auth-shell';

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface ApiError {
  code?: string;
  message?: string;
}

export default function LoginPage() {
  const router = useRouter();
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
      const meResponse = await fetch(`${apiUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${data.accessToken}` },
      });
      if (meResponse.ok) {
        const me = (await meResponse.json()) as {
          registrationIntent?: string;
          authorizedCompanies?: Array<{ id: string }>;
        };
        if (me.authorizedCompanies?.length) {
          sessionStorage.setItem('gestor.companyId', me.authorizedCompanies[0].id);
          router.push('/app/empresa');
        } else if (me.registrationIntent === 'COMPANY_MANAGER') {
          router.push('/onboarding/empresa');
        }
      }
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
