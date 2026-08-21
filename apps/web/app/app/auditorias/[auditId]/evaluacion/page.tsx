import { AuditEvaluationClient } from './audit-evaluation-client';

export default async function AuditEvaluationPage({
  params,
}: {
  params: Promise<{ auditId: string }>;
}) {
  const { auditId } = await params;
  return <AuditEvaluationClient auditId={auditId} />;
}
