'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';

import { PrivateShell } from '../../../components/private-shell';
import { ApiClientError, apiBlob, apiFetch, getMe } from '../../../lib/api';
import type { CurrentUser } from '../../../lib/api';
import type { Employee, EmployeeDocument, PrivateHealth } from '../../../lib/employees';
import { documentCategories, documentStatusLabels, formatDate, isPlatformAdmin } from '../../../lib/employees';

type Tab = 'general' | 'laboral' | 'social' | 'contacto' | 'soportes' | 'salud' | 'historial';

interface History {
  changes: Array<{ id: string; reason: string; createdAt: string; actor: { firstName: string; lastName: string }; fields: Array<{ id: string; fieldName: string; oldValue: { value: unknown }; newValue: { value: unknown }; sensitive: boolean }> }>;
  employmentStatuses: Array<{ id: string; fromStatus: string; toStatus: string; reason: string; effectiveDate: string; createdAt: string; actor: { firstName: string; lastName: string } }>;
}

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  return <div className="detail-item"><dt>{label}</dt><dd>{value === null || value === undefined || value === '' ? 'No registrado' : value}</dd></div>;
}

function HealthPanel({ employee, user }: { employee: Employee; user: CurrentUser }) {
  const admin = isPlatformAdmin(user);
  const editable = employee.registrationStatus === 'DRAFT' || admin;
  const [health, setHealth] = useState<PrivateHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void apiFetch<PrivateHealth>(`/api/v1/employees/${employee.id}/private-health`).then(setHealth).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'No fue posible consultar la información protegida.'));
  }, [employee.id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!health) return;
    setLoading(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    try {
      setHealth(await apiFetch<PrivateHealth>(`/api/v1/employees/${employee.id}/private-health`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conditionReportStatus: data.get('conditionReportStatus'),
          conditionDetail: String(data.get('conditionDetail') ?? '').trim() || undefined,
          expectedVersion: health.rowVersion ?? undefined,
          reason: String(data.get('reason') ?? '').trim() || undefined,
        }),
      }));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'No fue posible guardar la información protegida.');
    } finally {
      setLoading(false);
    }
  }

  if (error && !health) return <div className="form-message form-message--error">{error}</div>;
  if (!health) return <div className="empty-state">Descifrando información autorizada…</div>;

  return <section className="info-card protected-card"><div className="info-card__heading"><div><h2>Información privada de salud</h2><p>Contenido cifrado y disponible solo con permiso específico.</p></div><span>Acceso restringido</span></div><form className="health-form" onSubmit={save}><label><span>¿Reporta una condición?</span><select defaultValue={health.conditionReportStatus} disabled={!editable} name="conditionReportStatus"><option value="NO">No</option><option value="YES">Sí</option><option value="PREFER_NOT_TO_SAY">No informa</option></select></label><label className="field-wide"><span>Detalle protegido</span><textarea defaultValue={health.conditionDetail ?? ''} disabled={!editable} maxLength={4000} name="conditionDetail" rows={5} /></label>{employee.registrationStatus === 'FINALIZED' && admin ? <label className="field-wide"><span>Motivo administrativo *</span><textarea maxLength={1000} name="reason" required rows={3} /></label> : null}{error ? <div className="form-message form-message--error field-wide">{error}</div> : null}{editable ? <button className="primary-button" disabled={loading} type="submit">{loading ? 'Protegiendo…' : 'Guardar información protegida'}</button> : <p className="locked-copy">Registro finalizado: esta información está en modo de solo lectura.</p>}</form></section>;
}

function DocumentsPanel({ employee, canManage }: { employee: Employee; canManage: boolean }) {
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try { setDocuments(await apiFetch<EmployeeDocument[]>(`/api/v1/employees/${employee.id}/documents`)); }
    catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible cargar los soportes.'); }
  }, [employee.id]);

  useEffect(() => {
    let active = true;
    void apiFetch<EmployeeDocument[]>(`/api/v1/employees/${employee.id}/documents`)
      .then((data) => { if (active) setDocuments(data); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : 'No fue posible cargar los soportes.'); });
    return () => { active = false; };
  }, [employee.id]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setLoading(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/employees/${employee.id}/documents`, { method: 'POST', body: new FormData(form) });
      form.reset();
      await load();
    } catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible cargar el soporte.'); }
    finally { setLoading(false); }
  }

  async function download(document: EmployeeDocument) {
    try {
      const blob = await apiBlob(`/api/v1/employees/${employee.id}/documents/${document.id}/download`);
      const href = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = href;
      anchor.download = document.file.originalName;
      anchor.click();
      URL.revokeObjectURL(href);
    } catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible descargar el soporte.'); }
  }

  async function archive(documentId: string) {
    const reason = window.prompt('Indica el motivo para archivar el soporte:')?.trim();
    if (!reason) return;
    try {
      await apiFetch(`/api/v1/employees/${employee.id}/documents/${documentId}/archive`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });
      await load();
    } catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible archivar el soporte.'); }
  }

  return <div className="documents-layout">{canManage ? <form className="document-upload" onSubmit={upload}><div><h2>Agregar soporte</h2><p>PDF, JPG, JPEG, PNG o WEBP. Máximo 10 MB.</p></div><label><span>Categoría *</span><select name="category" required>{Object.entries(documentCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label><span>Archivo *</span><input accept=".pdf,.jpg,.jpeg,.png,.webp" name="file" required type="file" /></label><label><span>Fecha del documento</span><input name="documentDate" type="date" /></label><label><span>Vencimiento</span><input name="expirationDate" type="date" /></label><label className="field-wide"><span>Descripción</span><textarea maxLength={2000} name="description" rows={2} /></label><button className="primary-button" disabled={loading} type="submit">{loading ? 'Cargando…' : 'Cargar soporte'}</button></form> : null}{error ? <div className="form-message form-message--error">{error}</div> : null}<section className="document-list"><div className="info-card__heading"><h2>Soportes activos</h2><span>{documents.length} documento(s)</span></div>{documents.length ? documents.map((document) => <article className="document-row" key={document.id}><div className="document-icon" aria-hidden="true">↧</div><div><strong>{document.file.originalName}</strong><p>{document.categoryLabel}{document.description ? ` · ${document.description}` : ''}</p><small>Documento: {formatDate(document.documentDate)} · Vence: {formatDate(document.expirationDate)} · Cargado: {formatDate(document.createdAt)}</small></div><span className={`document-status document-status--${document.documentStatus === 'EXPIRED' ? 'critical' : document.documentStatus === 'EXPIRING' ? 'warning' : 'positive'}`}>{documentStatusLabels[document.documentStatus]}</span><div className="document-actions"><button onClick={() => void download(document)} type="button">Descargar</button>{canManage ? <button onClick={() => void archive(document.id)} type="button">Archivar</button> : null}</div></article>) : <div className="empty-state"><strong>Sin soportes activos</strong><p>Los archivos se agregan después de crear el empleado.</p></div>}</section></div>;
}

export function EmployeeDetailClient({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [tab, setTab] = useState<Tab>('general');
  const [action, setAction] = useState<'status' | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([getMe(), apiFetch<Employee>(`/api/v1/employees/${employeeId}`)]).then(([currentUser, data]) => { setUser(currentUser); setEmployee(data); }).catch((caught: unknown) => {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible cargar el empleado.');
    });
  }, [employeeId, router]);

  async function finalize() {
    if (!employee || !window.confirm('Al finalizar, un Supervisor ya no podrá editar los datos maestros. ¿Deseas continuar?')) return;
    try { setEmployee(await apiFetch<Employee>(`/api/v1/employees/${employee.id}/finalize`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedVersion: employee.rowVersion }) })); }
    catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible finalizar el registro.'); }
  }

  async function changeStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!employee) return;
    const data = new FormData(event.currentTarget);
    try {
      setEmployee(await apiFetch<Employee>(`/api/v1/employees/${employee.id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedVersion: employee.rowVersion, status: employee.employmentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE', reason: data.get('reason'), effectiveDate: data.get('effectiveDate') }) }));
      setAction(null);
    } catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible cambiar el estado laboral.'); }
  }

  async function showHistory() {
    setTab('historial');
    if (!history) {
      try { setHistory(await apiFetch<History>(`/api/v1/employees/${employeeId}/history`)); }
      catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible cargar el historial.'); }
    }
  }

  if (error && !employee) return <PrivateShell title="Empleado" description="Expediente laboral"><div className="form-message form-message--error">{error}</div></PrivateShell>;
  if (!employee || !user) return <div className="route-loading">Cargando expediente del empleado…</div>;
  const admin = isPlatformAdmin(user);
  const canManage = user.permissions.includes('EMPLOYEE_MANAGE');
  const canEdit = canManage && (employee.registrationStatus === 'DRAFT' || admin);
  const canSeeHealth = user.permissions.includes('SENSITIVE_INFORMATION_VIEW');
  const tabs: Array<[Tab, string]> = [['general', 'Información general'], ['laboral', 'Información laboral'], ['social', 'Seguridad social'], ['contacto', 'Contacto'], ['soportes', 'Soportes'], ...(canSeeHealth ? [['salud', 'Salud privada'] as [Tab, string]] : []), ...(user.permissions.includes('TRACEABILITY_VIEW') ? [['historial', 'Historial'] as [Tab, string]] : [])];

  return <PrivateShell title={`${employee.firstNames} ${employee.lastNames}`} description={`${employee.documentType} ${employee.documentNumber} · ${employee.position?.name ?? 'Sin cargo asignado'}`} action={<Link className="outline-button" href="/app/empleados">Volver al listado</Link>}>
    <section className="employee-detail-hero"><div className="employee-avatar">{employee.firstNames[0]}{employee.lastNames[0]}</div><div><div className="employee-badges"><span className={`status-pill status-pill--${employee.registrationStatus === 'FINALIZED' ? 'positive' : 'pending'}`}>{employee.registrationStatus === 'FINALIZED' ? 'Finalizado' : 'Borrador'}</span><span className={`status-pill status-pill--${employee.employmentStatus === 'ACTIVE' ? 'positive' : 'inactive'}`}>{employee.employmentStatus === 'ACTIVE' ? 'Activo' : 'Inactivo'}</span></div><h2>{employee.firstNames} {employee.lastNames}</h2><p>{employee.workCenter?.name ?? 'Sin centro de trabajo'} · {employee.age} años</p></div><div className="employee-hero-actions">{canEdit ? <Link className="outline-button" href={`/app/empleados/${employee.id}/editar`}>Editar datos</Link> : employee.registrationStatus === 'FINALIZED' ? <span className="locked-indicator">🔒 Registro finalizado</span> : null}{canManage && employee.registrationStatus === 'DRAFT' ? <button className="primary-button" onClick={() => void finalize()} type="button">Finalizar registro</button> : null}{canManage ? <button className="text-button" onClick={() => setAction(action ? null : 'status')} type="button">{employee.employmentStatus === 'ACTIVE' ? 'Marcar inactivo' : 'Reactivar'}</button> : null}</div></section>
    {error ? <div className="form-message form-message--error employee-detail-error">{error}</div> : null}
    {action === 'status' ? <form className="status-action-card" onSubmit={changeStatus}><div><strong>{employee.employmentStatus === 'ACTIVE' ? 'Cambiar a Inactivo' : 'Cambiar a Activo'}</strong><p>Este cambio no altera el estado Finalizado/Borrador.</p></div><label><span>Fecha efectiva *</span><input defaultValue={new Date().toISOString().slice(0, 10)} name="effectiveDate" required type="date" /></label><label><span>Motivo *</span><input maxLength={1000} minLength={3} name="reason" required /></label><button className="primary-button" type="submit">Confirmar cambio</button></form> : null}
    <nav className="employee-tabs" aria-label="Secciones del empleado">{tabs.map(([key, label]) => <button aria-current={tab === key ? 'page' : undefined} key={key} onClick={() => key === 'historial' ? void showHistory() : setTab(key)} type="button">{label}</button>)}</nav>
    <div className="employee-tab-content">
      {tab === 'general' ? <section className="info-card"><div className="info-card__heading"><h2>Información general</h2><span>Identificación personal</span></div><dl className="details-grid details-grid--three"><Detail label="Documento" value={`${employee.documentType} ${employee.documentNumber}`} /><Detail label="Fecha de nacimiento" value={formatDate(employee.birthDate)} /><Detail label="Edad calculada" value={`${employee.age} años`} /><Detail label="Género" value={employee.gender} /><Detail label="Grupo/RH" value={employee.bloodType} /><Detail label="Nivel educativo" value={employee.educationLevel} /></dl></section> : null}
      {tab === 'laboral' ? <section className="info-card"><div className="info-card__heading"><h2>Información laboral</h2><span>Vinculación actual</span></div><dl className="details-grid details-grid--three"><Detail label="Fecha de ingreso" value={formatDate(employee.hireDate)} /><Detail label="Fecha de retiro" value={formatDate(employee.terminationDate)} /><Detail label="Tipo de contrato" value={employee.contractType} /><Detail label="Cargo" value={employee.position?.name} /><Detail label="Ocupación" value={employee.occupation} /><Detail label="Profesión" value={employee.profession} /><Detail label="Centro de trabajo" value={employee.workCenter?.name} /><Detail label="Centro de costo" value={employee.costCenter?.name} /><Detail label="Salario / IBC" value={employee.salaryIbc ? `$ ${Number(employee.salaryIbc).toLocaleString('es-CO')}` : null} /><Detail label="Riesgo del cargo" value={employee.jobRiskLevel ? `Riesgo ${employee.jobRiskLevel}` : null} /></dl></section> : null}
      {tab === 'social' ? <section className="info-card"><div className="info-card__heading"><h2>Seguridad social</h2><span>Entidades de afiliación</span></div><dl className="details-grid"><Detail label="EPS" value={employee.eps} /><Detail label="ARL" value={employee.arl} /><Detail label="Fondo de pensiones" value={employee.pensionFund} /><Detail label="Caja de compensación" value={employee.compensationFund} /></dl></section> : null}
      {tab === 'contacto' ? <section className="info-card"><div className="info-card__heading"><h2>Contacto</h2><span>Datos personales y emergencia</span></div><dl className="details-grid details-grid--three"><Detail label="Teléfono" value={employee.phone} /><Detail label="Correo" value={employee.email} /><Detail label="Dirección" value={employee.address} /><Detail label="Departamento" value={employee.department} /><Detail label="Ciudad" value={employee.city} /><Detail label="Contacto de emergencia" value={employee.emergencyContactName} /><Detail label="Teléfono de emergencia" value={employee.emergencyContactPhone} /><Detail label="Parentesco" value={employee.emergencyRelationship} /></dl></section> : null}
      {tab === 'soportes' ? <DocumentsPanel canManage={user.permissions.includes('DOCUMENT_MANAGE')} employee={employee} /> : null}
      {tab === 'salud' && canSeeHealth ? <HealthPanel employee={employee} user={user} /> : null}
      {tab === 'historial' ? <section className="history-list"><div className="info-card__heading"><h2>Historial trazable</h2><span>Cambios administrativos y laborales</span></div>{!history ? <div className="empty-state">Cargando historial…</div> : history.changes.length || history.employmentStatuses.length ? <>{history.changes.map((change) => <article key={change.id}><strong>Cambio administrativo</strong><p>{change.reason}</p><small>{change.actor.firstName} {change.actor.lastName} · {formatDate(change.createdAt)}</small><ul>{change.fields.map((field) => <li key={field.id}><b>{field.fieldName}</b>: {field.sensitive ? '[PROTEGIDO]' : `${String(field.oldValue?.value ?? '—')} → ${String(field.newValue?.value ?? '—')}`}</li>)}</ul></article>)}{history.employmentStatuses.map((status) => <article key={status.id}><strong>Estado laboral: {status.fromStatus} → {status.toStatus}</strong><p>{status.reason}</p><small>{status.actor.firstName} {status.actor.lastName} · efectivo {formatDate(status.effectiveDate)}</small></article>)}</> : <div className="empty-state">Aún no existen cambios históricos.</div>}</section> : null}
    </div>
  </PrivateShell>;
}
