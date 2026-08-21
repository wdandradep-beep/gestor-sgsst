'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import { PrivateShell } from '../../../../components/private-shell';
import { ApiClientError, apiBlob, apiFetch } from '../../../../lib/api';
import type {
  AuditEvaluation,
  AuditEvidence,
  AuditResponse,
  AuditReview,
  EvaluationItem,
} from '../../../../lib/audits';

const answerLabels = {
  PENDING: 'Pendiente',
  COMPLIES: 'Cumple',
  NON_COMPLIES: 'No cumple',
  NOT_APPLICABLE: 'No aplica',
};
const reviewLabels = { PENDING: 'Pendiente revisión', APPROVED: 'Aprobado', RETURNED: 'Devuelto' };

interface HistoryResponse extends AuditResponse { reviews: AuditReview[] }

export function AuditEvaluationClient({ auditId }: { auditId: string }) {
  const router = useRouter();
  const [data, setData] = useState<AuditEvaluation | null>(null);
  const [cycle, setCycle] = useState('ALL');
  const [answer, setAnswer] = useState('ALL');
  const [review, setReview] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try { setData(await apiFetch<AuditEvaluation>(`/api/v1/audits/${auditId}/evaluation`)); }
    catch (caught: unknown) {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible cargar la evaluación.');
    }
  }, [auditId, router]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLocaleLowerCase('es-CO');
    return data.cycles
      .filter((item) => cycle === 'ALL' || item.code === cycle)
      .map((item) => ({ ...item, sections: item.sections.map((section) => ({
        ...section,
        items: section.items.filter((normItem) => {
          const matchesText = !query || normItem.numeral.toLocaleLowerCase('es-CO').includes(query) || normItem.title.toLocaleLowerCase('es-CO').includes(query);
          const matchesAnswer = answer === 'ALL' || normItem.answer === answer;
          const reviewStatus = normItem.latestReview?.status ?? 'PENDING';
          const matchesReview = review === 'ALL' || reviewStatus === review;
          return matchesText && matchesAnswer && matchesReview;
        }),
      })).filter((section) => section.items.length > 0) }))
      .filter((item) => item.sections.length > 0);
  }, [answer, cycle, data, review, search]);

  async function requestReview() {
    if (!data) return;
    setBusy(true); setError(null);
    try {
      await apiFetch(`/api/v1/audits/${auditId}/request-review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedVersion: data.audit.rowVersion }),
      });
      window.alert('La solicitud de revisión fue registrada. El Supervisor debe ejecutar el cambio global a En revisión.');
      await load();
    } catch (caught: unknown) { setError(caught instanceof Error ? caught.message : 'No fue posible solicitar revisión.'); }
    finally { setBusy(false); }
  }

  if (!data && !error) return <div className="route-loading">Cargando evaluación PHVA…</div>;
  if (!data) return <PrivateShell title="Evaluación PHVA" description="Auditoría"><div className="form-message form-message--error">{error}</div></PrivateShell>;
  const risk = ['', 'I', 'II', 'III', 'IV', 'V'][data.snapshot.riskClass];

  return (
    <PrivateShell
      title="Evaluación PHVA"
      description={`${data.audit.code} · ${data.audit.name}`}
      action={<Link className="outline-button" href={`/app/auditorias/${auditId}`}>Volver al detalle</Link>}
    >
      {data.snapshot.technicalNoOfficial && <div className="normative-warning"><strong>Catálogo técnico de demostración — NO OFICIAL</strong><span>La evaluación usa el snapshot congelado y no afirma contenido regulatorio oficial.</span></div>}
      <section className="evaluation-header-card">
        <div><span>Perfil snapshot</span><strong>{data.snapshot.profile?.code ?? '—'}</strong><small>{data.snapshot.declaredWorkerCount} trabajadores · Riesgo {risk}</small></div>
        <div className="evaluation-progress"><span><i style={{ width: `${data.summary.progressPercent}%` }} /></span><strong>{data.summary.progressPercent}%</strong><small>{data.summary.pendingItems} ítems pendientes</small></div>
        <div><span>Score técnico</span><strong>{data.summary.scorePercent ?? '—'}{data.summary.scorePercent ? '%' : ''}</strong><small>No equivale a certificación legal.</small></div>
        {data.actions.canRequestReview && <button className="primary-button" disabled={busy || data.summary.pendingItems > 0} onClick={() => void requestReview()} type="button">Solicitar revisión</button>}
      </section>

      <section className="evaluation-phva-cards">
        {(['P', 'H', 'V', 'A'] as const).map((code) => {
          const found = data.cycles.find((item) => item.code === code);
          return <article className={`evaluation-phva-card evaluation-phva-card--${code.toLowerCase()}`} key={code}><span>{code}</span><div><strong>{{ P: 'Planear', H: 'Hacer', V: 'Verificar', A: 'Actuar' }[code]}</strong><small>{found?.itemCount ?? 0} ítems</small></div><b>{found?.scorePercent ?? '0'}%</b></article>;
        })}
      </section>

      <section className="evaluation-filters">
        <label><span>Ciclo</span><select onChange={(event) => setCycle(event.target.value)} value={cycle}><option value="ALL">Todos</option><option value="P">Planear</option><option value="H">Hacer</option><option value="V">Verificar</option><option value="A">Actuar</option></select></label>
        <label><span>Respuesta</span><select onChange={(event) => setAnswer(event.target.value)} value={answer}><option value="ALL">Todas</option>{Object.entries(answerLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label><span>Revisión</span><select onChange={(event) => setReview(event.target.value)} value={review}><option value="ALL">Todas</option>{Object.entries(reviewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="filter-search"><span>Buscar</span><input onChange={(event) => setSearch(event.target.value)} placeholder="Numeral o descripción" type="search" value={search} /></label>
      </section>

      {error && <div className="form-message form-message--error audit-detail-error">{error}</div>}
      {!filtered.length ? <div className="empty-state"><strong>No hay ítems para estos filtros</strong></div> : (
        <div className="evaluation-cycles">
          {filtered.map((cycleItem) => (
            <section className="evaluation-cycle" key={cycleItem.code}>
              <header><span className={`cycle-badge cycle-badge--${cycleItem.code.toLowerCase()}`}>{cycleItem.code}</span><div><h2>{cycleItem.name}</h2><p>{cycleItem.itemCount} ítems en el snapshot</p></div></header>
              {cycleItem.sections.map((section) => (
                <details open key={section.code}>
                  <summary><span>{section.name}</span><small>{section.items.length} ítems visibles</small></summary>
                  <div className="evaluation-items">
                    {section.items.map((item) => <EvaluationItemCard auditId={auditId} item={item} key={item.id} onChanged={load} />)}
                  </div>
                </details>
              ))}
            </section>
          ))}
        </div>
      )}
    </PrivateShell>
  );
}

function EvaluationItemCard({ auditId, item, onChanged }: { auditId: string; item: EvaluationItem; onChanged: () => Promise<void> }) {
  const [selected, setSelected] = useState(item.answer);
  const [observation, setObservation] = useState(item.latestResponse?.observation ?? '');
  const [justification, setJustification] = useState(item.latestResponse?.justification ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(null);
    try {
      await apiFetch(`/api/v1/audits/${auditId}/items/${item.id}/response`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: selected, observation, justification, expectedVersion: item.rowVersion }),
      });
      await onChanged();
    } catch (caught: unknown) { setMessage(caught instanceof Error ? caught.message : 'No fue posible guardar la respuesta.'); }
    finally { setBusy(false); }
  }

  async function reviewResponse(status: 'APPROVED' | 'RETURNED') {
    const reason = status === 'RETURNED' ? window.prompt('Indica el motivo de devolución:') : undefined;
    if (status === 'RETURNED' && !reason?.trim()) return;
    setBusy(true); setMessage(null);
    try {
      await apiFetch(`/api/v1/audits/${auditId}/items/${item.id}/reviews`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason, expectedVersion: item.rowVersion }),
      });
      await onChanged();
    } catch (caught: unknown) { setMessage(caught instanceof Error ? caught.message : 'No fue posible revisar el ítem.'); }
    finally { setBusy(false); }
  }

  const reviewStatus = item.latestReview?.status ?? 'PENDING';
  return (
    <article className={`evaluation-item evaluation-item--${reviewStatus.toLowerCase()}`}>
      <header><div><code>{item.numeral}</code><h3>{item.title}</h3></div><div className="evaluation-item-meta"><span>Peso {item.weight}</span><span className={`review-pill review-pill--${reviewStatus.toLowerCase()}`}>{reviewLabels[reviewStatus]}</span></div></header>
      {(item.criterion || item.verificationMode) && <div className="evaluation-criterion"><strong>Criterio / verificación</strong><p>{item.criterion || item.verificationMode}</p></div>}
      <form className="evaluation-response-form" onSubmit={save}>
        <label><span>Respuesta</span><select disabled={!item.actions.canEdit || busy} onChange={(event) => setSelected(event.target.value as EvaluationItem['answer'])} value={selected}><option value="PENDING">Pendiente</option><option value="COMPLIES">Cumple</option><option value="NON_COMPLIES">No cumple</option><option value="NOT_APPLICABLE">No aplica</option></select></label>
        <label><span>Observación {selected === 'NON_COMPLIES' ? '*' : ''}</span><textarea disabled={!item.actions.canEdit || busy} onChange={(event) => setObservation(event.target.value)} rows={2} value={observation} /></label>
        <label><span>Justificación {selected === 'NOT_APPLICABLE' ? '*' : ''}</span><textarea disabled={!item.actions.canEdit || busy} onChange={(event) => setJustification(event.target.value)} rows={2} value={justification} /></label>
        {item.actions.canEdit && <button className="primary-button" disabled={busy || selected === 'PENDING'} type="submit">{busy ? 'Guardando…' : item.latestResponse ? 'Guardar nueva versión' : 'Guardar respuesta'}</button>}
      </form>
      {item.warnings.map((warning) => <div className="evaluation-warning" key={warning}>{warning}</div>)}
      {item.actions.canReview && <div className="review-actions"><span>Revisión del Supervisor</span><button className="action-button action-button--primary" disabled={busy} onClick={() => void reviewResponse('APPROVED')} type="button">Aprobar</button><button className="action-button action-button--warning" disabled={busy} onClick={() => void reviewResponse('RETURNED')} type="button">Devolver</button></div>}
      {message && <div className="form-message form-message--error">{message}</div>}
      <div className="evaluation-item-tools"><HistoryPanel auditId={auditId} itemId={item.id} /><EvidencePanel auditId={auditId} canEdit={item.actions.canEdit} itemId={item.id} onChanged={onChanged} /></div>
    </article>
  );
}

function HistoryPanel({ auditId, itemId }: { auditId: string; itemId: string }) {
  const [history, setHistory] = useState<HistoryResponse[] | null>(null);
  async function open(event: React.SyntheticEvent<HTMLDetailsElement>) {
    if (event.currentTarget.open && !history) setHistory(await apiFetch<HistoryResponse[]>(`/api/v1/audits/${auditId}/items/${itemId}/responses`));
  }
  return <details className="item-tool-panel" onToggle={(event) => void open(event)}><summary>Historial de respuestas</summary><div>{history === null ? 'Cargando…' : !history.length ? 'Sin respuestas registradas.' : history.map((entry) => <article key={entry.id}><strong>v{entry.version} · {answerLabels[entry.answer]}</strong><span>{entry.respondedBy ? `${entry.respondedBy.firstName} ${entry.respondedBy.lastName}` : 'Sistema'} · {entry.authorRole}</span><p>{entry.observation || entry.justification || 'Sin observación.'}</p><small>{new Date(entry.createdAt).toLocaleString('es-CO')}</small></article>)}</div></details>;
}

function EvidencePanel({ auditId, itemId, canEdit, onChanged }: { auditId: string; itemId: string; canEdit: boolean; onChanged: () => Promise<void> }) {
  const [files, setFiles] = useState<AuditEvidence[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  async function load() { setFiles(await apiFetch<AuditEvidence[]>(`/api/v1/audits/${auditId}/items/${itemId}/evidence`)); }
  async function open(event: React.SyntheticEvent<HTMLDetailsElement>) { if (event.currentTarget.open && !files) await load(); }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      await apiFetch(`/api/v1/audits/${auditId}/items/${itemId}/evidence`, { method: 'POST', body: form });
      event.currentTarget.reset(); await load(); await onChanged();
    } catch (caught: unknown) { setMessage(caught instanceof Error ? caught.message : 'No fue posible cargar la evidencia.'); }
  }
  async function download(file: AuditEvidence) {
    const blob = await apiBlob(`/api/v1/audits/${auditId}/items/${itemId}/evidence/${file.id}/download`);
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.file.originalName; anchor.click(); URL.revokeObjectURL(url);
  }
  return <details className="item-tool-panel" onToggle={(event) => void open(event)}><summary>Evidencias ({files?.filter((file) => !file.archivedAt).length ?? '…'})</summary><div>{canEdit && <form className="evidence-upload-inline" onSubmit={upload}><input accept=".pdf,.jpg,.jpeg,.png,.webp" name="file" required type="file" /><input maxLength={2000} name="description" placeholder="Descripción opcional" /><button className="outline-button" type="submit">Cargar</button></form>}{message && <div className="form-message form-message--error">{message}</div>}{files === null ? 'Cargando…' : files.filter((file) => !file.archivedAt).map((file) => <article className="evidence-inline-row" key={file.id}><div><strong>{file.file.originalName}</strong><small>{file.description || 'Sin descripción'} · {(Number(file.file.sizeBytes) / 1024).toFixed(1)} KB</small></div><button className="text-button" onClick={() => void download(file)} type="button">Descargar</button></article>)}</div></details>;
}
