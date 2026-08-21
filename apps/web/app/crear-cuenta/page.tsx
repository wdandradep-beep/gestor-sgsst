'use client';

import { FormEvent, useState } from 'react';

import { AuthShell } from '../components/auth-shell';

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

type RegistrationIntent = 'COMPANY_MANAGER' | 'AUDITOR';

interface ApiResponse {
  code?: string;
  message?: string;
  user?: { status?: string };
  details?: { errors?: string[] };
}

export default function CreateAccountPage() {
  const [intent, setIntent] = useState<RegistrationIntent>('COMPANY_MANAGER');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<'error' | 'pending' | 'success'>('error');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch(`${apiUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: formData.get('firstName'),
          lastName: formData.get('lastName'),
          email: formData.get('email'),
          password: formData.get('password'),
          registrationIntent: intent,
        }),
      });
      const data = (await response.json()) as ApiResponse;

      if (!response.ok) {
        setMessageTone('error');
        setMessage(
          data.details?.errors?.[0] ?? data.message ?? 'No fue posible crear la cuenta.',
        );
        return;
      }

      const pending = data.user?.status === 'PENDING';
      setMessageTone(pending ? 'pending' : 'success');
      setMessage(
        pending
          ? 'Tu cuenta de auditor quedó pendiente. Un administrador debe autorizarte para una empresa.'
          : 'Tu cuenta fue creada. Ya puedes iniciar sesión y continuar con el registro de tu empresa.',
      );
      form.reset();
      setIntent('COMPANY_MANAGER');
    } catch {
      setMessageTone('error');
      setMessage('No pudimos conectar con el servicio. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Registro"
      title="Crea tu cuenta"
      description="Cuéntanos cómo deseas usar Gestor SG-SST para preparar tu acceso."
      footerText="¿Ya tienes una cuenta?"
      footerLinkLabel="Iniciar sesión"
      footerHref="/login"
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset className="intent-fieldset">
          <legend>¿Cómo deseas usar Gestor SG-SST?</legend>
          <label className={`intent-option ${intent === 'COMPANY_MANAGER' ? 'is-selected' : ''}`}>
            <input
              checked={intent === 'COMPANY_MANAGER'}
              name="registrationIntent"
              onChange={() => setIntent('COMPANY_MANAGER')}
              type="radio"
              value="COMPANY_MANAGER"
            />
            <span>
              <strong>Registrar y gestionar mi empresa</strong>
              <small>Comienza el proceso para organizar el SG-SST de tu organización.</small>
            </span>
          </label>
          <label className={`intent-option ${intent === 'AUDITOR' ? 'is-selected' : ''}`}>
            <input
              checked={intent === 'AUDITOR'}
              name="registrationIntent"
              onChange={() => setIntent('AUDITOR')}
              type="radio"
              value="AUDITOR"
            />
            <span>
              <strong>Registrarme como auditor</strong>
              <small>Tu cuenta quedará pendiente hasta recibir una autorización.</small>
            </span>
          </label>
        </fieldset>

        <div className="form-grid">
          <label>
            <span>Nombres</span>
            <input maxLength={80} minLength={2} name="firstName" required />
          </label>
          <label>
            <span>Apellidos</span>
            <input maxLength={80} minLength={2} name="lastName" required />
          </label>
        </div>

        <label>
          <span>Correo electrónico</span>
          <input autoComplete="email" name="email" required type="email" />
        </label>

        <label>
          <span>Contraseña</span>
          <input
            autoComplete="new-password"
            maxLength={128}
            minLength={12}
            name="password"
            required
            type="password"
          />
          <small className="field-hint">
            Mínimo 12 caracteres, con mayúscula, minúscula, número y símbolo.
          </small>
        </label>

        {message ? (
          <div className={`form-message form-message--${messageTone}`} role="status">
            {message}
          </div>
        ) : null}

        <button className="primary-button" disabled={loading} type="submit">
          {loading ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
    </AuthShell>
  );
}
