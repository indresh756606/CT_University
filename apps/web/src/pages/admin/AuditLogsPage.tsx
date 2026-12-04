import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';

interface AuditRow {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  requestId: string | null;
  detailsJson: string | null;
  createdAt: string;
}

export function AuditLogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => apiFetch<{ logs: AuditRow[] }>('/audit-logs'),
  });

  return (
    <AdminShell
      title="Audit Logs & Traceability"
      subtitle="Immutable record of imports, eligibility overrides, approvals, generation jobs, publications, revocations, and admin logins"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Timestamp</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Actor</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Action</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Entity</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-light-on-surface-variant">
                  Loading audit logs...
                </td>
              </tr>
            )}
            {(data?.logs ?? []).map((log) => (
              <tr key={log.id}>
                <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold">{log.actorName}</div>
                  <div className="font-mono text-xs text-light-on-surface-variant">
                    {log.actorRole}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs font-semibold">{log.action}</td>
                <td className="px-4 py-3 text-xs">{log.entityType}</td>
                <td className="px-4 py-3 font-mono text-xs text-light-on-surface-variant max-w-md truncate">
                  {log.detailsJson ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
