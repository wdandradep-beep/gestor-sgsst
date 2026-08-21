'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, ReactNode, useEffect, useState } from 'react';

import { ApiClientError, apiFetch, getMe } from '../../lib/api';

interface OnboardingResponse {
  company: { id: string };
  applicability: { profile: { code: string; name: string } };
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="form-section">
      <div className="form-section__heading">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="company-form-grid">{children}</div>
    </section>
  );
}

function optional(form: FormData, key: string): string | undefined {
  const value = String(form.get(key) ?? '').trim();
  return value || undefined;
}

export default function CompanyOnboardingPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void getMe()
      .then((user) => {
        if (user.registrationIntent !== 'COMPANY_MANAGER') {
          router.replace(user.authorizedCompanies.length ? '/app/empresa' : '/login');
          return;
        }
        if (user.authorizedCompanies.length) {
          sessionStorage.setItem('gestor.companyId', user.authorizedCompanies[0].id);
          router.replace('/app/empresa');
          return;
        }
        setChecking(false);
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    const data = new FormData(event.currentTarget);

    try {
      const response = await apiFetch<OnboardingResponse>('/api/v1/onboarding/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          legalName: String(data.get('legalName') ?? ''),
          tradeName: optional(data, 'tradeName'),
          personType: String(data.get('personType') ?? 'LEGAL'),
          documentType: String(data.get('documentType') ?? 'NIT'),
          documentNumber: String(data.get('documentNumber') ?? ''),
          taxRegime: optional(data, 'taxRegime'),
          legalRepresentative: String(data.get('legalRepresentative') ?? ''),
          sgsstResponsible: String(data.get('sgsstResponsible') ?? ''),
          sgsstEmail: String(data.get('sgsstEmail') ?? ''),
          companyEmail: String(data.get('companyEmail') ?? ''),
          phone: String(data.get('phone') ?? ''),
          declaredWorkerCount: Number(data.get('declaredWorkerCount')),
          riskClass: Number(data.get('riskClass')),
          ciiuCode: String(data.get('ciiuCode') ?? ''),
          economicActivity: String(data.get('economicActivity') ?? ''),
          department: String(data.get('department') ?? ''),
          city: String(data.get('city') ?? ''),
          address: String(data.get('address') ?? ''),
          website: optional(data, 'website'),
        }),
      });
      sessionStorage.setItem('gestor.companyId', response.company.id);
      router.push('/app/empresa');
    } catch (error: unknown) {
      setMessage(
        error instanceof ApiClientError
          ? error.message
          : 'No pudimos completar el registro empresarial. Intenta nuevamente.',
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return <div className="route-loading">Verificando tu acceso empresarial…</div>;
  }

  return (
    <main className="onboarding-page">
      <header className="onboarding-header">
        <div className="brand-mark brand-mark--private">
          <span className="brand-mark__symbol">G</span>
          <span><strong>Gestor SG-SST</strong><small>Registro empresarial</small></span>
        </div>
        <div className="onboarding-progress"><span>Paso único</span><strong>Datos de la empresa</strong></div>
      </header>

      <div className="onboarding-intro">
        <p className="page-eyebrow">Configura tu organización</p>
        <h1>Registra la información de tu empresa</h1>
        <p>Con estos datos determinaremos automáticamente el perfil normativo aplicable. Podrás actualizar la información posteriormente.</p>
      </div>

      <form className="company-form" onSubmit={submit}>
        <FormSection title="Información empresarial" description="Identificación legal y tributaria de la organización.">
          <label className="field-wide"><span>Razón social *</span><input maxLength={200} minLength={2} name="legalName" required /></label>
          <label><span>Nombre comercial</span><input maxLength={200} name="tradeName" /></label>
          <label><span>Tipo de persona *</span><select defaultValue="LEGAL" name="personType" required><option value="LEGAL">Persona jurídica</option><option value="NATURAL">Persona natural</option></select></label>
          <label><span>Tipo de documento *</span><select defaultValue="NIT" name="documentType" required><option value="NIT">NIT</option><option value="CC">Cédula de ciudadanía</option><option value="CE">Cédula de extranjería</option></select></label>
          <label><span>NIT o documento *</span><input maxLength={50} minLength={3} name="documentNumber" placeholder="900123456-7" required /></label>
          <label><span>Régimen tributario</span><input maxLength={100} name="taxRegime" /></label>
        </FormSection>

        <FormSection title="Responsables" description="Personas encargadas de la representación y del SG-SST.">
          <label><span>Representante legal *</span><input maxLength={200} minLength={2} name="legalRepresentative" required /></label>
          <label><span>Responsable SG-SST *</span><input maxLength={200} minLength={2} name="sgsstResponsible" required /></label>
          <label><span>Correo SG-SST *</span><input maxLength={255} name="sgsstEmail" required type="email" /></label>
        </FormSection>

        <FormSection title="Clasificación" description="Información usada para seleccionar el perfil normativo vigente.">
          <label><span>Trabajadores declarados *</span><input min={1} name="declaredWorkerCount" required type="number" /></label>
          <label><span>Clase de riesgo *</span><select defaultValue="2" name="riskClass" required><option value="1">Riesgo I</option><option value="2">Riesgo II</option><option value="3">Riesgo III</option><option value="4">Riesgo IV</option><option value="5">Riesgo V</option></select></label>
          <label><span>Código CIIU *</span><input maxLength={20} name="ciiuCode" required /></label>
          <label className="field-wide"><span>Actividad económica *</span><textarea minLength={2} name="economicActivity" required rows={3} /></label>
        </FormSection>

        <FormSection title="Ubicación y contacto" description="Canales institucionales y sede principal.">
          <label><span>Departamento *</span><input maxLength={100} minLength={2} name="department" required /></label>
          <label><span>Ciudad *</span><input maxLength={100} minLength={2} name="city" required /></label>
          <label className="field-wide"><span>Dirección *</span><input maxLength={250} minLength={3} name="address" required /></label>
          <label><span>Teléfono *</span><input maxLength={30} minLength={5} name="phone" required type="tel" /></label>
          <label><span>Correo empresarial *</span><input maxLength={255} name="companyEmail" required type="email" /></label>
          <label><span>Sitio web</span><input maxLength={255} name="website" placeholder="https://empresa.com" type="url" /></label>
        </FormSection>

        {message ? <div className="form-message form-message--error" role="alert">{message}</div> : null}
        <div className="form-actions"><p>El logo es opcional y podrás agregarlo después.</p><button className="primary-button" disabled={loading} type="submit">{loading ? 'Registrando empresa…' : 'Completar registro empresarial'}</button></div>
      </form>
    </main>
  );
}
