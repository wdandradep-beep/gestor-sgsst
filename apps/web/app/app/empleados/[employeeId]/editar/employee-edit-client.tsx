'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';

import { EmployeeForm } from '../../../../components/employee-form';
import { PrivateShell } from '../../../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../../../lib/api';
import type { CatalogItem, Employee } from '../../../../lib/employees';
import { employeePayload, isPlatformAdmin } from '../../../../lib/employees';

export function EmployeeEditClient({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [positions, setPositions] = useState<CatalogItem[]>([]);
  const [workCenters, setWorkCenters] = useState<CatalogItem[]>([]);
  const [costCenters, setCostCenters] = useState<CatalogItem[]>([]);
  const [administrative, setAdministrative] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([getMe(), apiFetch<Employee>(`/api/v1/employees/${employeeId}`)]).then(async ([user, data]) => {
      const admin = isPlatformAdmin(user);
      if (!user.permissions.includes('EMPLOYEE_MANAGE') || (data.registrationStatus === 'FINALIZED' && !admin)) {
        router.replace(`/app/empleados/${employeeId}`);
        return;
      }
      setAdministrative(data.registrationStatus === 'FINALIZED');
      const [catalogPositions, catalogWorkCenters, catalogCostCenters] = await Promise.all([
        apiFetch<CatalogItem[]>(`/api/v1/companies/${data.companyId}/positions`),
        apiFetch<CatalogItem[]>(`/api/v1/companies/${data.companyId}/work-centers`),
        apiFetch<CatalogItem[]>(`/api/v1/companies/${data.companyId}/cost-centers`),
      ]);
      setEmployee(data);
      setPositions(catalogPositions);
      setWorkCenters(catalogWorkCenters);
      setCostCenters(catalogCostCenters);
    }).catch((caught: unknown) => {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible preparar la edición.');
    });
  }, [employeeId, router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!employee) return;
    setLoading(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const changes = employeePayload(form);
    try {
      const path = administrative ? `/api/v1/admin/employees/${employee.id}` : `/api/v1/employees/${employee.id}`;
      const body = administrative
        ? { expectedVersion: employee.rowVersion, reason: String(form.get('reason') ?? '').trim(), changes }
        : { expectedVersion: employee.rowVersion, ...changes };
      await apiFetch<Employee>(path, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      router.push(`/app/empleados/${employee.id}`);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'No fue posible guardar los cambios.');
    } finally {
      setLoading(false);
    }
  }

  if (!employee) return <div className="route-loading">Preparando la edición…{error ? <span>{error}</span> : null}</div>;
  return <PrivateShell title={administrative ? 'Editar registro finalizado' : 'Editar empleado'} description={administrative ? 'Solo un Administrador puede realizar este cambio y debe justificarlo.' : 'Completa el borrador antes de finalizar el expediente.'} action={<Link className="outline-button" href={`/app/empleados/${employee.id}`}>Cancelar edición</Link>}><EmployeeForm administrative={administrative} costCenters={costCenters} employee={employee} error={error} loading={loading} onSubmit={save} positions={positions} workCenters={workCenters} /></PrivateShell>;
}
