import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface IntegrationRow {
  id: string;
  providerCode: string;
  displayName: string;
  mode: string;
  lastStatus: string;
  notes: string | null;
  syncLogs: Array<{
    id: string;
    status: string;
    message: string;
    createdAt: string;
  }>;
}

export function IntegrationsPage() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => apiFetch<{ integrations: IntegrationRow[] }>('/integrations'),
  });

  const testBoundary = async (providerCode: string) => {
    const res = await apiFetch<{ log: { message: string } }>(
      `/integrations/${providerCode}/test-boundary`,
      { method: 'POST' }
    );
    setMsg(`${providerCode}: ${res.log.message}`);
    await qc.invalidateQueries({ queryKey: ['integrations'] });
  };

  return (
    <AdminShell
      title="SmartExam, UCanAssess & UMS Integration Boundary"
      subtitle="Read-only integration governance. No scraping or unauthorized writes to external CTU examination platforms."
    >
      {msg && (
        <div className="p-3.5 rounded-sm bg-info-container text-on-info-container text-body-md">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {(data?.integrations ?? []).map((integ) => (
          <div
            key={integ.id}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-light-on-surface-variant">
                  {integ.providerCode}
                </span>
                <StatusBadge
                  status={
                    integ.mode === 'MANUAL_IMPORT_FALLBACK' ? 'DATA_IMPORTED' : 'DRAFT'
                  }
                  label={integ.mode}
                />
              </div>
              <h2 className="font-headline text-headline-sm mt-2">{integ.displayName}</h2>
              <p className="text-body-sm text-light-on-surface-variant mt-1">
                {integ.notes}
              </p>
            </div>

            <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
              <button
                type="button"
                onClick={() => testBoundary(integ.providerCode)}
                className="w-full px-3 py-2 rounded-sm border border-light-outline-variant bg-white font-label text-label-sm hover:bg-light-surface-container-low"
              >
                Probe Adapter Boundary
              </button>
              {integ.syncLogs[0] && (
                <div className="text-xs text-light-on-surface-variant">
                  Latest: {integ.syncLogs[0].message}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
