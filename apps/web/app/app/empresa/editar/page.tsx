'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';

import { PrivateShell } from '../../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../../lib/api';
import type { Company } from '../../../lib/company';

function optional(form: FormData, key: string): string | null {
  const value = String(form.get(key) ?? '').trim();
  return value || null;
}

export default function EditCompanyPage() {
  const router = useRouter();
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(false);
  const [logoLoading, setLogoLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [logoMessage, setLogoMessage] = useState<string | null>(null);

  useEffect(() => {
    void getMe()
      .then(async (user) => {
        if (!user.authorizedCompanies.length) {
          router.replace(user.registrationIntent === 'COMPANY_MANAGER' ? '/onboarding/empresa' : '/login');
          return;
        }
        const stored = sessionStorage.getItem('gestor.companyId');
        const companyId = user.authorizedCompanies.some((item) => item.id === stored)
          ? stored!
          : user.authorizedCompanies[0].id;
        const data = await apiFetch<Company>(`/api/v1/companies/${companyId}`);
        if (!data.canManage) {
          router.replace('/app/empresa');
          return;
        }
        sessionStorage.setItem('gestor.companyId', companyId);
        setCompany(data);
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!company) return;
    setLoading(true);
    setMessage(null);
    const data = new FormData(event.currentTarget);

    try {
      const response = await apiFetch<{ company: Company }>(`/api/v1/companies/${company.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedVersion: company.rowVersion,
          legalName: String(data.get('legalName') ?? ''),
          tradeName: optional(data, 'tradeName'),
          personType: String(data.get('personType') ?? 'LEGAL'),
          documentType: String(data.get('documentType') ?? ''),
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
      setCompany(response.company);
      router.push('/app/empresa');
    } catch (error: unknown) {
      setMessage(error instanceof ApiClientError ? error.message : 'No fue posible guardar los cambios.');
    } finally {
      setLoading(false);
    }
  }

  async function uploadLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!company) return;
    setLogoLoading(true);
    setLogoMessage(null);
    try {
      await apiFetch(`/api/v1/companies/${company.id}/logo`, {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      const refreshed = await apiFetch<Company>(`/api/v1/companies/${company.id}`);
      setCompany(refreshed);
      setLogoMessage('Logo actualizado correctamente.');
      event.currentTarget.reset();
    } catch (error: unknown) {
      setLogoMessage(error instanceof ApiClientError ? error.message : 'No fue posible cargar el logo.');
    } finally {
      setLogoLoading(false);
    }
  }

  if (!company) return <div className="route-loading">Preparando la edición de la empresa…</div>;

  return (
    <PrivateShell title="Editar empresa" description="Actualiza la información institucional. Los cambios críticos quedan registrados.">
      <form className="logo-upload-card" onSubmit={uploadLogo}>
        <div><h2>Logo de la empresa</h2><p>JPG, JPEG, PNG o WEBP. Tamaño máximo de 10 MB.</p></div>
        <input accept="image/jpeg,image/png,image/webp" aria-label="Archivo de logo" name="file" required type="file" />
        <button className="outline-button" disabled={logoLoading} type="submit">{logoLoading ? 'Cargando…' : 'Actualizar logo'}</button>
        {logoMessage ? <span className="inline-message">{logoMessage}</span> : null}
      </form>

      <form className="company-form company-form--edit" onSubmit={save}>
        <section className="form-section"><div className="form-section__heading"><h2>Información empresarial</h2><p>Identificación legal y tributaria.</p></div><div className="company-form-grid">
          <label className="field-wide"><span>Razón social *</span><input defaultValue={company.legalName} maxLength={200} minLength={2} name="legalName" required /></label>
          <label><span>Nombre comercial</span><input defaultValue={company.tradeName ?? ''} maxLength={200} name="tradeName" /></label>
          <label><span>Tipo de persona *</span><select defaultValue={company.personType} name="personType" required><option value="LEGAL">Persona jurídica</option><option value="NATURAL">Persona natural</option></select></label>
          <label><span>Tipo de documento *</span><input defaultValue={company.documentType} maxLength={50} name="documentType" required /></label>
          <label><span>NIT o documento *</span><input defaultValue={company.documentNumber} maxLength={50} minLength={3} name="documentNumber" required /></label>
          <label><span>Régimen tributario</span><input defaultValue={company.taxRegime ?? ''} maxLength={100} name="taxRegime" /></label>
        </div></section>
        <section className="form-section"><div className="form-section__heading"><h2>Responsables</h2><p>Representación y gestión del SG-SST.</p></div><div className="company-form-grid">
          <label><span>Representante legal *</span><input defaultValue={company.legalRepresentative} maxLength={200} minLength={2} name="legalRepresentative" required /></label>
          <label><span>Responsable SG-SST *</span><input defaultValue={company.sgsstResponsible} maxLength={200} minLength={2} name="sgsstResponsible" required /></label>
          <label><span>Correo SG-SST *</span><input defaultValue={company.sgsstEmail} maxLength={255} name="sgsstEmail" required type="email" /></label>
        </div></section>
        <section className="form-section"><div className="form-section__heading"><h2>Clasificación</h2><p>Modificar trabajadores o riesgo recalcula el perfil normativo y genera trazabilidad.</p></div><div className="company-form-grid">
          <label><span>Trabajadores declarados *</span><input defaultValue={company.declaredWorkerCount} min={1} name="declaredWorkerCount" required type="number" /></label>
          <label><span>Clase de riesgo *</span><select defaultValue={company.riskClass} name="riskClass" required><option value="1">Riesgo I</option><option value="2">Riesgo II</option><option value="3">Riesgo III</option><option value="4">Riesgo IV</option><option value="5">Riesgo V</option></select></label>
          <label><span>Código CIIU *</span><input defaultValue={company.ciiuCode} maxLength={20} name="ciiuCode" required /></label>
          <label className="field-wide"><span>Actividad económica *</span><textarea defaultValue={company.economicActivity} minLength={2} name="economicActivity" required rows={3} /></label>
        </div></section>
        <section className="form-section"><div className="form-section__heading"><h2>Ubicación y contacto</h2><p>Canales institucionales y sede principal.</p></div><div className="company-form-grid">
          <label><span>Departamento *</span><input defaultValue={company.department} maxLength={100} minLength={2} name="department" required /></label>
          <label><span>Ciudad *</span><input defaultValue={company.city} maxLength={100} minLength={2} name="city" required /></label>
          <label className="field-wide"><span>Dirección *</span><input defaultValue={company.address} maxLength={250} minLength={3} name="address" required /></label>
          <label><span>Teléfono *</span><input defaultValue={company.phone} maxLength={30} minLength={5} name="phone" required /></label>
          <label><span>Correo empresarial *</span><input defaultValue={company.companyEmail} maxLength={255} name="companyEmail" required type="email" /></label>
          <label><span>Sitio web</span><input defaultValue={company.website ?? ''} maxLength={255} name="website" type="url" /></label>
        </div></section>
        {message ? <div className="form-message form-message--error" role="alert">{message}</div> : null}
        <div className="form-actions"><button className="outline-button" onClick={() => router.back()} type="button">Cancelar</button><button className="primary-button" disabled={loading} type="submit">{loading ? 'Guardando cambios…' : 'Guardar cambios'}</button></div>
      </form>
    </PrivateShell>
  );
}
