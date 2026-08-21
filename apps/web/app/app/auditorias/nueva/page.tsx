'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';

import { PrivateShell } from '../../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../../lib/api';
import { selectedAuditCompany } from '../../../lib/audits';
import type { CompanyNormativeCatalog } from '../../../lib/normative';

interface CreatedAudit { id: string }

export default function NewAuditPage() {
  const router = useRouter();
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CompanyNormativeCatalog | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getMe().then(async (user) => {
      const selected = selectedAuditCompany(user.authorizedCompanies);
      if (!selected || !user.permissions.includes('AUDIT_MANAGE')) {
        router.replace('/app/auditorias');
        return;
      }
      setCompanyId(selected);
      setCatalog(await apiFetch<CompanyNormativeCatalog>(`/api/v1/companies/${selected}/normative-catalog`));
    }).catch((caught: unknown) => {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible preparar la auditoría.');
    });
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId) return;
    setSaving(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const created = await apiFetch<CreatedAudit>('/api/v1/audits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId,
          code: String(form.get('code') ?? '').trim(),
          name: String(form.get('name') ?? '').trim(),
          period: Number(form.get('period')),
          area: String(form.get('area') ?? '').trim() || undefined,
          objective: String(form.get('objective') ?? '').trim() || undefined,
          scope: String(form.get('scope') ?? '').trim() || undefined,
          initialNotes: String(form.get('initialNotes') ?? '').trim() || undefined,
          startDate: String(form.get('startDate')),
          plannedEndDate: String(form.get('plannedEndDate') ?? '') || undefined,
        }),
      });
      router.push(`/app/auditorias/${created.id}`);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'No fue posible crear la auditoría.');
      setSaving(false);
    }
  }

  return (
    <PrivateShell title="Nueva auditoría" description="Define el alcance y congela el catálogo aplicable en un snapshot inmutable.">
      {catalog?.catalog.catalogType === 'TECHNICAL_DEMO' && (
        <div className="normative-warning" role="status">
          <strong>Catálogo técnico de demostración — NO OFICIAL</strong>
          <span>La auditoría congelará este fixture técnico. No representa contenido oficial de la Resolución 0312 de 2019.</span>
        </div>
      )}
      {catalog && (
        <section className="audit-snapshot-preview">
          <div><span>Perfil calculado</span><strong>{catalog.catalog.profile.code}</strong><small>{catalog.catalog.profile.name}</small></div>
          <div><span>Trabajadores / riesgo</span><strong>{catalog.companyClassification.workerCount} · Riesgo {['', 'I', 'II', 'III', 'IV', 'V'][catalog.companyClassification.riskClass]}</strong><small>Datos actuales; se congelarán al crear.</small></div>
          <div><span>Catálogo resultante</span><strong>{catalog.catalog.summary.totalItems} ítems</strong><small>{catalog.catalog.version.name}</small></div>
        </section>
      )}
      <form className="audit-create-form" onSubmit={submit}>
        <section className="form-section">
          <div className="form-section__heading"><span className="section-number">1</span><h2>Identificación</h2><p>Código único, nombre y periodo de trabajo.</p></div>
          <div className="company-form-grid">
            <label><span>Código *</span><input maxLength={80} name="code" placeholder="AUD-2026-001" required /></label>
            <label><span>Periodo *</span><input defaultValue={new Date().getFullYear()} max={2100} min={2000} name="period" required type="number" /></label>
            <label className="field-wide"><span>Nombre *</span><input maxLength={250} name="name" placeholder="Auditoría interna SG-SST" required /></label>
            <label className="field-wide"><span>Área o proceso</span><input maxLength={200} name="area" placeholder="Toda la organización" /></label>
          </div>
        </section>
        <section className="form-section">
          <div className="form-section__heading"><span className="section-number">2</span><h2>Alcance</h2><p>Contexto que acompañará el snapshot histórico.</p></div>
          <div className="company-form-grid">
            <label className="field-wide"><span>Objetivo</span><textarea name="objective" rows={3} /></label>
            <label className="field-wide"><span>Alcance</span><textarea name="scope" rows={3} /></label>
            <label className="field-wide"><span>Notas iniciales</span><textarea name="initialNotes" rows={3} /></label>
          </div>
        </section>
        <section className="form-section">
          <div className="form-section__heading"><span className="section-number">3</span><h2>Fechas</h2><p>Planeación temporal de la auditoría.</p></div>
          <div className="company-form-grid">
            <label><span>Fecha de inicio *</span><input defaultValue={new Date().toISOString().slice(0, 10)} name="startDate" required type="date" /></label>
            <label><span>Finalización prevista</span><input name="plannedEndDate" type="date" /></label>
          </div>
        </section>
        {error && <div className="form-message form-message--error">{error}</div>}
        <div className="form-actions">
          <p>El Auditor puede asignarse después. La creación es transaccional.</p>
          <Link className="outline-button" href="/app/auditorias">Cancelar</Link>
          <button className="primary-button" disabled={saving || !catalog} type="submit">{saving ? 'Creando snapshot…' : 'Crear auditoría'}</button>
        </div>
      </form>
    </PrivateShell>
  );
}
