'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';

import { PrivateShell } from '../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../lib/api';
import type { CatalogItem, DocumentStatus, EmployeeListItem, EmploymentStatus, RegistrationStatus } from '../../lib/employees';
import { documentStatusLabels, selectedCompany } from '../../lib/employees';

interface EmployeeResponse {
  data: EmployeeListItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

interface Filters {
  search: string;
  status: '' | EmploymentStatus;
  registrationStatus: '' | RegistrationStatus;
  positionId: string;
  workCenterId: string;
  documentStatus: '' | DocumentStatus;
  page: number;
  pageSize: 10 | 25 | 50;
  sort: 'name_asc' | 'name_desc' | 'document_asc' | 'created_desc';
}

const initialFilters: Filters = { search: '', status: '', registrationStatus: '', positionId: '', workCenterId: '', documentStatus: '', page: 1, pageSize: 25, sort: 'name_asc' };

function fromUrl(): Filters {
  const query = new URLSearchParams(window.location.search);
  const pageSize = Number(query.get('pageSize'));
  return {
    ...initialFilters,
    search: query.get('search') ?? '',
    status: (query.get('status') as Filters['status']) ?? '',
    registrationStatus: (query.get('registrationStatus') as Filters['registrationStatus']) ?? '',
    positionId: query.get('positionId') ?? '',
    workCenterId: query.get('workCenterId') ?? '',
    documentStatus: (query.get('documentStatus') as Filters['documentStatus']) ?? '',
    page: Math.max(1, Number(query.get('page')) || 1),
    pageSize: pageSize === 10 || pageSize === 50 ? pageSize : 25,
    sort: (query.get('sort') as Filters['sort']) || 'name_asc',
  };
}

function statusClass(status: DocumentStatus) {
  return status === 'EXPIRED' ? 'critical' : status === 'EXPIRING' ? 'warning' : status === 'CURRENT' ? 'positive' : 'neutral';
}

export default function EmployeesPage() {
  const router = useRouter();
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [response, setResponse] = useState<EmployeeResponse | null>(null);
  const [positions, setPositions] = useState<CatalogItem[]>([]);
  const [workCenters, setWorkCenters] = useState<CatalogItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (selected: string, values: Filters) => {
    setLoading(true);
    setError(null);
    const query = new URLSearchParams({ companyId: selected, page: String(values.page), pageSize: String(values.pageSize), sort: values.sort });
    Object.entries(values).forEach(([key, value]) => {
      if (!['page', 'pageSize', 'sort'].includes(key) && value) query.set(key, String(value));
    });
    const visible = new URLSearchParams(query);
    visible.delete('companyId');
    window.history.replaceState(null, '', `${window.location.pathname}${visible.size ? `?${visible}` : ''}`);
    try {
      setResponse(await apiFetch<EmployeeResponse>(`/api/v1/employees?${query}`));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'No fue posible cargar los empleados.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const urlFilters = fromUrl();
    void getMe().then(async (user) => {
      setFilters(urlFilters);
      const selected = selectedCompany(user);
      if (!selected || !user.permissions.includes('EMPLOYEE_VIEW')) {
        router.replace('/app/empresa');
        return;
      }
      setCompanyId(selected);
      const [catalogPositions, catalogWorkCenters] = await Promise.all([
        apiFetch<CatalogItem[]>(`/api/v1/companies/${selected}/positions`),
        apiFetch<CatalogItem[]>(`/api/v1/companies/${selected}/work-centers`),
      ]);
      setPositions(catalogPositions);
      setWorkCenters(catalogWorkCenters);
      await load(selected, urlFilters);
    }).catch((caught: unknown) => {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible preparar el módulo.');
      setLoading(false);
    });
  }, [load, router]);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId) return;
    const data = new FormData(event.currentTarget);
    const next: Filters = {
      search: String(data.get('search') ?? '').trim(),
      status: String(data.get('status') ?? '') as Filters['status'],
      registrationStatus: String(data.get('registrationStatus') ?? '') as Filters['registrationStatus'],
      positionId: String(data.get('positionId') ?? ''),
      workCenterId: String(data.get('workCenterId') ?? ''),
      documentStatus: String(data.get('documentStatus') ?? '') as Filters['documentStatus'],
      page: 1,
      pageSize: Number(data.get('pageSize')) as Filters['pageSize'],
      sort: String(data.get('sort') ?? 'name_asc') as Filters['sort'],
    };
    setFilters(next);
    void load(companyId, next);
  }

  function go(page: number) {
    if (!companyId) return;
    const next = { ...filters, page };
    setFilters(next);
    void load(companyId, next);
  }

  return (
    <PrivateShell title="Empleados" description="Expedientes laborales y soportes documentales por empresa." action={<Link className="primary-link employee-new-link" href="/app/empleados/nuevo">Nuevo empleado</Link>}>
      <section className="employee-summary" aria-label="Resumen del listado"><div><span>Personas encontradas</span><strong>{response?.pagination.total ?? 0}</strong></div><p>Los registros en borrador pueden completarse y finalizarse cuando cuenten con toda la información requerida.</p></section>

      <form className="employee-filters" onSubmit={apply}>
        <label className="filter-search"><span>Buscar</span><input defaultValue={filters.search} key={`search-${filters.search}`} name="search" placeholder="Nombre o documento" /></label>
        <label><span>Estado laboral</span><select defaultValue={filters.status} name="status"><option value="">Todos</option><option value="ACTIVE">Activos</option><option value="INACTIVE">Inactivos</option></select></label>
        <label><span>Registro</span><select defaultValue={filters.registrationStatus} name="registrationStatus"><option value="">Todos</option><option value="DRAFT">Borrador</option><option value="FINALIZED">Finalizado</option></select></label>
        <label><span>Cargo</span><select defaultValue={filters.positionId} name="positionId"><option value="">Todos</option>{positions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label><span>Centro de trabajo</span><select defaultValue={filters.workCenterId} name="workCenterId"><option value="">Todos</option>{workCenters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label><span>Soportes</span><select defaultValue={filters.documentStatus} name="documentStatus"><option value="">Todos</option>{Object.entries(documentStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label><span>Orden</span><select defaultValue={filters.sort} name="sort"><option value="name_asc">Apellido A–Z</option><option value="name_desc">Apellido Z–A</option><option value="document_asc">Documento</option><option value="created_desc">Más recientes</option></select></label>
        <label><span>Por página</span><select defaultValue={filters.pageSize} name="pageSize"><option value="10">10</option><option value="25">25</option><option value="50">50</option></select></label>
        <button className="outline-button" type="submit">Aplicar filtros</button>
      </form>

      {error ? <div className="form-message form-message--error">{error}</div> : null}
      <section className="employee-table-card" aria-busy={loading}>
        {loading ? <div className="empty-state">Cargando empleados…</div> : response?.data.length ? <div className="employee-table-wrap"><table className="employee-table"><thead><tr><th>Empleado</th><th>Documento</th><th>Cargo / centro</th><th>Registro</th><th>Estado</th><th>Soportes</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{response.data.map((employee) => <tr key={employee.id}><td><strong>{employee.firstNames} {employee.lastNames}</strong></td><td>{employee.documentType} {employee.documentNumber}</td><td><strong>{employee.position?.name ?? 'Sin cargo'}</strong><small>{employee.workCenter?.name ?? 'Sin centro'}</small></td><td><span className={`status-pill status-pill--${employee.registrationStatus === 'FINALIZED' ? 'positive' : 'pending'}`}>{employee.registrationStatus === 'FINALIZED' ? 'Finalizado' : 'Borrador'}</span></td><td>{employee.employmentStatus === 'ACTIVE' ? 'Activo' : 'Inactivo'}</td><td><span className={`document-status document-status--${statusClass(employee.documentStatus)}`}>{documentStatusLabels[employee.documentStatus]} · {employee.documentCount}</span></td><td><Link className="table-link" href={`/app/empleados/${employee.id}`}>Ver ficha</Link></td></tr>)}</tbody></table></div> : <div className="empty-state"><strong>No hay empleados para estos filtros.</strong><p>Prueba otra búsqueda o crea el primer registro.</p></div>}
        {response && response.pagination.totalPages > 1 ? <footer className="pagination"><button disabled={response.pagination.page <= 1} onClick={() => go(response.pagination.page - 1)} type="button">Anterior</button><span>Página {response.pagination.page} de {response.pagination.totalPages}</span><button disabled={response.pagination.page >= response.pagination.totalPages} onClick={() => go(response.pagination.page + 1)} type="button">Siguiente</button></footer> : null}
      </section>
    </PrivateShell>
  );
}
