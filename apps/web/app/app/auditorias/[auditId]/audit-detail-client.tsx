'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { PrivateShell } from '../../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../../lib/api';
import { auditStatusLabels, type AuditDetail, type AuditStatus } from '../../../lib/audits';

interface EligibleAuditor { id: string; firstName: string; lastName: string; email: string }

const ordinaryTransitions: Partial<Record<AuditStatus, Array<{ status: AuditStatus; label: string; tone: string; reason?: boolean }>>> = {
  DRAFT: [
    { status: 'IN_PROGRESS', label: 'Iniciar auditoría', tone: 'primary' },
    { status: 'CANCELED', label: 'Cancelar', tone: 'danger', reason: true },
  ],
  IN_PROGRESS: [
    { status: 'IN_REVIEW', label: 'Pasar a revisión', tone: 'primary' },
    { status: 'CANCELED', label: 'Cancelar', tone: 'danger', reason: true },
  ],
  IN_REVIEW: [
    { status: 'IN_PROGRESS', label: 'Devolver al Auditor', tone: 'warning', reason: true },
    { status: 'FINALIZED', label: 'Finalizar auditoría', tone: 'primary' },
    { status: 'CANCELED', label: 'Cancelar', tone: 'danger', reason: true },
  ],
  REOPENED: [
    { status: 'IN_REVIEW', label: 'Pasar a revisión', tone: 'primary' },
    { status: 'CANCELED', label: 'Cancelar', tone: 'danger', reason: true },
  ],
};

export function AuditDetailClient({ auditId }: { auditId: string }) {
  const router = useRouter();
  const [audit, setAudit] = useState<AuditDetail | null>(null);
  const [eligible, setEligible] = useState<EligibleAuditor[]>([]);
  const [selectedAuditor, setSelectedAuditor] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const user = await getMe();
      const detail = await apiFetch<AuditDetail>(`/api/v1/audits/${auditId}`);
      setAudit(detail);
      if (detail.actions.canAssign && user.permissions.includes('AUDIT_MANAGE')) {
        setEligible(await apiFetch<EligibleAuditor[]>(`/api/v1/audits/${auditId}/eligible-auditors`));
      }
    } catch (caught: unknown) {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible cargar la auditoría.');
    }
  }, [auditId, router]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  async function assign() {
    if (!audit || !selectedAuditor) return;
    await action(async () => {
      await apiFetch(`/api/v1/audits/${auditId}/assignments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auditorUserId: selectedAuditor, expectedVersion: audit.rowVersion }),
      });
    });
  }

  async function revoke() {
    if (!audit?.activeAssignment) return;
    const reason = window.prompt('Indica el motivo de revocación de la asignación:');
    if (!reason?.trim()) return;
    await action(async () => {
      await apiFetch(`/api/v1/audits/${auditId}/assignments/${audit.activeAssignment!.id}`, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, expectedVersion: audit.rowVersion }),
      });
    });
  }

  async function transition(toStatus: AuditStatus, needsReason = false) {
    if (!audit) return;
    const reason = needsReason ? window.prompt('Indica el motivo de este cambio de estado:') : null;
    if (needsReason && !reason?.trim()) return;
    await action(async () => {
      await apiFetch(`/api/v1/audits/${auditId}/transitions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toStatus, expectedVersion: audit.rowVersion, reason }),
      });
    });
  }

  async function action(run: () => Promise<void>) {
    setBusy(true); setError(null);
    try { await run(); await load(); }
    catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible completar la acción.'); }
    finally { setBusy(false); }
  }

  if (!audit && !error) return <div className="route-loading">Cargando auditoría…</div>;
  if (!audit) return <PrivateShell title="Auditoría" description="Detalle operativo"><div className="form-message form-message--error">{error}</div></PrivateShell>;
  const transitions = ordinaryTransitions[audit.status] ?? [];
  const risk = ['', 'I', 'II', 'III', 'IV', 'V'][audit.snapshot.riskClass];

  return (
    <PrivateShell
      title={audit.name}
      description={`${audit.code} · ${audit.company.legalName}`}
      action={<Link className="outline-button" href="/app/auditorias">Volver al listado</Link>}
    >
      {audit.snapshot.technicalNoOfficial && <div className="normative-warning"><strong>Snapshot técnico — NO OFICIAL</strong><span>Los ítems de esta auditoría provienen del fixture técnico de demostración.</span></div>}
      <section className="audit-detail-hero">
        <div className="audit-detail-title">
          <span className={`status-pill audit-status audit-status--${audit.status.toLowerCase()}`}>{audit.statusLabel}</span>
          <h2>{audit.code}</h2>
          <p>{audit.snapshot.norm?.name ?? 'Norma snapshot'} · {audit.snapshot.version?.name ?? 'Versión snapshot'}</p>
        </div>
        <div className="audit-score-main"><span>Progreso</span><strong>{audit.summary.progressPercent}%</strong><small>{audit.summary.pendingItems} pendientes</small></div>
        <div className="audit-score-main"><span>Score técnico</span><strong>{audit.summary.scorePercent ?? '—'}{audit.summary.scorePercent ? '%' : ''}</strong><small>No equivale a certificación legal.</small></div>
        <Link className="primary-button audit-evaluate-link" href={`/app/auditorias/${audit.id}/evaluacion`}>Abrir evaluación PHVA</Link>
      </section>

      <section className="audit-metrics">
        <article><span>Ítems</span><strong>{audit.summary.totalItems}</strong></article>
        <article><span>Cumple</span><strong>{audit.summary.complies}</strong></article>
        <article><span>No cumple</span><strong>{audit.summary.nonComplies}</strong></article>
        <article><span>No aplica</span><strong>{audit.summary.notApplicable}</strong></article>
        <article><span>Aprobados</span><strong>{audit.summary.approved}</strong></article>
        <article className={audit.summary.returned ? 'metric-warning' : ''}><span>Devueltos</span><strong>{audit.summary.returned}</strong></article>
      </section>

      {audit.actions.canManage && (
        <section className="audit-action-panel">
          <div><h2>Control de la auditoría</h2><p>Las transiciones y asignaciones conservan historial.</p></div>
          <div className="audit-transition-actions">
            {transitions.map((item) => <button className={`action-button action-button--${item.tone}`} disabled={busy} key={item.status} onClick={() => void transition(item.status, item.reason)} type="button">{item.label}</button>)}
            {audit.actions.canReopen && <button className="action-button action-button--warning" disabled={busy} onClick={() => void transition('REOPENED', true)} type="button">Reabrir auditoría</button>}
          </div>
        </section>
      )}

      {audit.actions.canAssign && (
        <section className="audit-assignment-card">
          <div><h2>Auditor responsable</h2><p>{audit.activeAssignment ? `${audit.activeAssignment.auditor.firstName} ${audit.activeAssignment.auditor.lastName}` : 'Sin Auditor asignado'}</p></div>
          <label><span>Asignar o reasignar</span><select onChange={(event) => setSelectedAuditor(event.target.value)} value={selectedAuditor}><option value="">Selecciona un Auditor autorizado</option>{eligible.map((person) => <option key={person.id} value={person.id}>{person.firstName} {person.lastName} · {person.email}</option>)}</select></label>
          <button className="primary-button" disabled={busy || !selectedAuditor} onClick={() => void assign()} type="button">Guardar asignación</button>
          {audit.activeAssignment && <button className="text-button text-button--danger" disabled={busy} onClick={() => void revoke()} type="button">Revocar actual</button>}
        </section>
      )}

      {error && <div className="form-message form-message--error audit-detail-error">{error}</div>}

      <section className="audit-detail-grid">
        <article className="info-card"><div className="info-card__heading"><h2>Snapshot de aplicabilidad</h2><span>Inmutable</span></div><dl className="details-grid"><div className="detail-item"><dt>Perfil</dt><dd>{audit.snapshot.profile?.code ?? '—'}</dd></div><div className="detail-item"><dt>Trabajadores</dt><dd>{audit.snapshot.declaredWorkerCount}</dd></div><div className="detail-item"><dt>Riesgo</dt><dd>{risk}</dd></div><div className="detail-item"><dt>Periodo</dt><dd>{audit.period}</dd></div></dl></article>
        <article className="info-card"><div className="info-card__heading"><h2>Planeación</h2><span>Contexto</span></div><dl className="details-grid"><div className="detail-item"><dt>Inicio</dt><dd>{new Date(audit.startDate).toLocaleDateString('es-CO')}</dd></div><div className="detail-item"><dt>Fin previsto</dt><dd>{audit.plannedEndDate ? new Date(audit.plannedEndDate).toLocaleDateString('es-CO') : 'Sin definir'}</dd></div><div className="detail-item field-wide"><dt>Objetivo</dt><dd>{audit.objective || 'Sin registrar'}</dd></div></dl></article>
      </section>

      <section className="audit-history-card"><h2>Historial de estados</h2>{audit.statusHistory.map((entry) => <article key={entry.id}><span className="audit-history-marker" /><div><strong>{auditStatusLabels[entry.fromStatus]} → {auditStatusLabels[entry.toStatus]}</strong><p>{entry.reason || 'Transición registrada por el sistema.'}</p><small>{entry.changedBy.firstName} {entry.changedBy.lastName} · {new Date(entry.createdAt).toLocaleString('es-CO')}</small></div></article>)}</section>
    </PrivateShell>
  );
}
