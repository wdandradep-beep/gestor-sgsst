import { AuditDetailClient } from './audit-detail-client';

export default async function AuditDetailPage({
  params,
}: {
  params: Promise<{ auditId: string }>;
}) {
  const { auditId } = await params;
  return <AuditDetailClient auditId={auditId} />;
}
