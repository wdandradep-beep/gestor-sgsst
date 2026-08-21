'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';

import { EmployeeForm } from '../../../components/employee-form';
import { PrivateShell } from '../../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../../lib/api';
import type { CatalogItem, Employee } from '../../../lib/employees';
import { employeePayload, selectedCompany } from '../../../lib/employees';

export default function NewEmployeePage() {
  const router = useRouter();
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [positions, setPositions] = useState<CatalogItem[]>([]);
  const [workCenters, setWorkCenters] = useState<CatalogItem[]>([]);
  const [costCenters, setCostCenters] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getMe().then(async (user) => {
      const selected = selectedCompany(user);
      if (!selected || !user.permissions.includes('EMPLOYEE_MANAGE')) {
        router.replace('/app/empleados');
        return;
      }
      setCompanyId(selected);
      const [catalogPositions, catalogWorkCenters, catalogCostCenters] = await Promise.all([
        apiFetch<CatalogItem[]>(`/api/v1/companies/${selected}/positions`),
        apiFetch<CatalogItem[]>(`/api/v1/companies/${selected}/work-centers`),
        apiFetch<CatalogItem[]>(`/api/v1/companies/${selected}/cost-centers`),
      ]);
      setPositions(catalogPositions);
      setWorkCenters(catalogWorkCenters);
      setCostCenters(catalogCostCenters);
      setReady(true);
    }).catch((caught: unknown) => {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace('/login');
      else setError(caught instanceof Error ? caught.message : 'No fue posible preparar el formulario.');
    });
  }, [router]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId) return;
    setLoading(true);
    setError(null);
    try {
      const employee = await apiFetch<Employee>('/api/v1/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...employeePayload(new FormData(event.currentTarget)), companyId }),
      });
      router.push(`/app/empleados/${employee.id}`);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'No fue posible crear el empleado.');
    } finally {
      setLoading(false);
    }
  }

  if (!ready) return <div className="route-loading">Preparando el nuevo expediente…{error ? <span>{error}</span> : null}</div>;

  return (
    <PrivateShell title="Nuevo empleado" description="Crea un borrador y completa la información antes de finalizarlo." action={<Link className="outline-button" href="/app/empleados">Volver al listado</Link>}>
      <EmployeeForm costCenters={costCenters} error={error} loading={loading} onSubmit={create} positions={positions} workCenters={workCenters} />
    </PrivateShell>
  );
}
