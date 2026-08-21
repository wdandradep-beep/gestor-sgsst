import { Suspense } from 'react';

import { EmployeeEditClient } from './employee-edit-client';

export default function EditEmployeePage({ params }: PageProps<'/app/empleados/[employeeId]/editar'>) {
  return <Suspense fallback={<div className="route-loading">Preparando la edición…</div>}><EmployeeEditRoute params={params} /></Suspense>;
}

async function EmployeeEditRoute({ params }: { params: Promise<{ employeeId: string }> }) {
  const { employeeId } = await params;
  return <EmployeeEditClient employeeId={employeeId} />;
}
