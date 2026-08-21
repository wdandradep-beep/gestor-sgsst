import { Suspense } from 'react';

import { EmployeeDetailClient } from './employee-detail-client';

export default function EmployeePage({ params }: PageProps<'/app/empleados/[employeeId]'>) {
  return <Suspense fallback={<div className="route-loading">Cargando expediente del empleado…</div>}><EmployeeRoute params={params} /></Suspense>;
}

async function EmployeeRoute({ params }: { params: Promise<{ employeeId: string }> }) {
  const { employeeId } = await params;
  return <EmployeeDetailClient employeeId={employeeId} />;
}
