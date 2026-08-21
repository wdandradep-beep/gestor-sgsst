'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';

import { PrivateShell } from '../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../lib/api';
import {
  auditStatusLabels,
  selectedAuditCompany,
  type AuditListItem,
} from '../../lib/audits';

interface AuditListResponse {
  items: AuditListItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export default function AuditsPage() {
  const router = useRouter();
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [data, setData] = useState<AuditListResponse | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (selected: string, search = '', status = '') => {
    setLoading(true);
    setError(null);
    const query = new URLSearchParams({ companyId: selected, page: '1', pageSize: '25' });
    if (search) query.set('search', search);
    if (status) query.set('status', status);
    try {
      setData(await apiFetch<AuditListResponse>(`/api/v1/audits?${query}`));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'No fue posible cargar las auditorías.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void getMe()
      .then(async (user) => {
        const selected = selectedAuditCompany(user.authorizedCompanies);
        if (!selected || !user.permissions.includes('AUDIT_VIEW')) {
          router.replace('/app/empresa');
          return;
        }
        setCompanyId(selected);
        setCanManage(user.permissions.includes('AUDIT_MANAGE'));
        await load(selected);
      })
      .catch((caught: unknown) => {
        if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
        else setError(caught instanceof Error ? caught.message : 'No fue posible preparar el módulo.');
        setLoading(false);
      });
  }, [load, router]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId) return;
    const form = new FormData(event.currentTarget);
    void load(companyId, String(form.get('search') ?? ''), String(form.get('status') ?? ''));
  }

  return (
    <PrivateShell
      title="Auditorías SG-SST"
      description="Gestiona el ciclo de evaluación PHVA con snapshot normativo e historial trazable."
      action={canManage ? <Link className="primary-button audit-new-link" href="/app/auditorias/nueva">Nueva auditoría</Link> : undefined}
    >
      <form className="audit-filters" onSubmit={filter}>
        <label className="filter-search">
          <span>Buscar</span>
          <input name="search" placeholder="Código o nombre de auditoría" />
        </label>
        <label>
          <span>Estado</span>
          <select name="status" defaultValue="">
            <option value="">Todos</option>
            {Object.entries(auditStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button className="outline-button" type="submit">Aplicar filtros</button>
      </form>

      {error && <div className="form-message form-message--error">{error}</div>}
      {loading ? <div className="audit-loading">Cargando auditorías…</div> : (
        <section className="audit-list-card">
          <header>
            <div><strong>{data?.pagination.total ?? 0}</strong><span> auditorías visibles</span></div>
            <small>El alcance es validado por el backend.</small>
          </header>
          {!data?.items.length ? <div className="empty-state"><strong>No hay auditorías</strong><p>Crea una auditoría o ajusta los filtros.</p></div> : (
            <div className="audit-list">
              {data.items.map((audit) => (
                <Link className="audit-list-row" href={`/app/auditorias/${audit.id}`} key={audit.id}>
                  <span className={`audit-status-dot audit-status-dot--${audit.status.toLowerCase()}`} />
                  <div className="audit-list-main">
                    <small>{audit.code}</small>
                    <strong>{audit.name}</strong>
                    <span>{audit.profile?.code ?? 'Perfil snapshot'} · {new Date(audit.startDate).toLocaleDateString('es-CO')}</span>
                  </div>
                  <div className="audit-list-assignee">
                    <small>Auditor</small>
                    <span>{audit.assignedAuditor ? `${audit.assignedAuditor.firstName} ${audit.assignedAuditor.lastName}` : 'Sin asignar'}</span>
                  </div>
                  <div className="audit-progress-mini">
                    <span><i style={{ width: `${audit.summary.progressPercent}%` }} /></span>
                    <small>{audit.summary.progressPercent}% evaluado</small>
                  </div>
                  <span className={`status-pill audit-status audit-status--${audit.status.toLowerCase()}`}>{audit.statusLabel}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </PrivateShell>
  );
}
