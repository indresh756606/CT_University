import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface AdmitCardRow {
  id: string;
  filename: string;
  status: string;
  currentVersion: number;
  templateVersion: number;
  qrToken: string;
  generatedAt: string | null;
  student: {
    enrollmentNumber: string;
    rollNumber: string | null;
    fullName: string;
    school: { name: string };
    programme: { code: string };
  };
  session: { id: string; code: string; name: string };
  template: { name: string };
}

export function RepositoryPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const { data: sessionsData } = useQuery({
    queryKey: ['sessions-list'],
    queryFn: () =>
      apiFetch<{ sessions: Array<{ id: string; code: string; name: string }> }>(
        '/examination/sessions'
      ),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admit-cards-repo', q, sessionId, statusFilter],
    queryFn: () =>
      apiFetch<{ admitCards: AdmitCardRow[] }>(
        `/admit-cards?q=${encodeURIComponent(q)}&sessionId=${encodeURIComponent(
          sessionId
        )}&status=${encodeURIComponent(statusFilter)}`
      ),
  });

  const publishCard = async (id: string) => {
    await apiFetch(`/admit-cards/${id}/publish`, { method: 'POST' });
    setMsg('Admit card published to student portal.');
    await qc.invalidateQueries({ queryKey: ['admit-cards-repo'] });
  };

  const revokeCard = async (id: string) => {
    const reason = window.prompt('Enter official reason for revoking this admit card (min 5 chars):');
    if (!reason || reason.trim().length < 5) return;
    await apiFetch(`/admit-cards/${id}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ action: 'REVOKE', reason: reason.trim() }),
    });
    setMsg('Admit card revoked and QR verification invalidated.');
    await qc.invalidateQueries({ queryKey: ['admit-cards-repo'] });
  };

  const publishAllInSession = async () => {
    if (!sessionId) return;
    const res = await apiFetch<{ publishedCount: number }>('/admit-cards/publish-session', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
    setMsg(`Published ${res.publishedCount} admit cards and marked session PUBLISHED.`);
    await qc.invalidateQueries({ queryKey: ['admit-cards-repo'] });
  };

  return (
    <AdminShell
      title="Admit Card Repository & Publication"
      subtitle="Search generated admit cards, download A4 PDFs, publish approved cards, or revoke compromised/outdated cards"
      actions={
        sessionId && (
          <button
            type="button"
            onClick={publishAllInSession}
            className="px-4 py-2 rounded-sm bg-success text-on-success font-label text-label-lg"
          >
            Approve &amp; Publish Session Cards
          </button>
        )
      }
    >
      {msg && (
        <div className="p-3 rounded-sm bg-success-container text-on-success-container text-body-md">
          {msg}
        </div>
      )}

      {/* Filters */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search student name, enrollment, or roll no..."
          className="flex-1 min-w-[220px] rounded-sm border border-light-outline px-3 py-2 text-sm"
        />
        <select
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          className="rounded-sm border border-light-outline px-3 py-2 text-sm bg-white"
        >
          <option value="">All Sessions</option>
          {(sessionsData?.sessions ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-sm border border-light-outline px-3 py-2 text-sm bg-white"
        >
          <option value="">Active Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="APPROVED">Approved</option>
          <option value="PUBLISHED">Published</option>
          <option value="REVOKED">Revoked</option>
          <option value="SUPERSEDED">Superseded</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Student</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Session</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Template / Ver</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Status</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-light-on-surface-variant">
                  Loading admit cards...
                </td>
              </tr>
            )}
            {(data?.admitCards ?? []).map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <div className="font-title text-title-md">{c.student.fullName}</div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant">
                    {c.student.enrollmentNumber} • {c.student.programme.code}
                  </div>
                </td>
                <td className="px-4 py-3 text-body-md">{c.session.name}</td>
                <td className="px-4 py-3 text-body-sm">
                  {c.template.name} <span className="font-mono">(v{c.currentVersion})</span>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                  <a
                    href={`/api/v1/admit-cards/${c.id}/download`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-label-sm font-label text-light-secondary hover:underline"
                  >
                    View PDF
                  </a>
                  <a
                    href={`/verify/${c.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-label-sm font-label text-light-on-surface-variant hover:underline"
                  >
                    QR Check
                  </a>
                  {c.status !== 'PUBLISHED' && c.status !== 'REVOKED' && (
                    <button
                      type="button"
                      onClick={() => publishCard(c.id)}
                      className="text-label-sm font-label text-success hover:underline"
                    >
                      Publish
                    </button>
                  )}
                  {c.status !== 'REVOKED' && (
                    <button
                      type="button"
                      onClick={() => revokeCard(c.id)}
                      className="text-label-sm font-label text-light-error hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
