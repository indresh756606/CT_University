import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface SessionRow {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  status: string;
  circularNumber: string | null;
  category: { id: string; name: string };
  _count: { registrations: number; admitCards: number };
}

export function SessionsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['sessions-page'],
    queryFn: () => apiFetch<{ sessions: SessionRow[] }>('/examination/sessions'),
  });
  const { data: catData } = useQuery({
    queryKey: ['exam-categories'],
    queryFn: () =>
      apiFetch<{ categories: Array<{ id: string; code: string; name: string }> }>(
        '/examination/categories'
      ),
  });

  const [newCatCode, setNewCatCode] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const transition = async (id: string, status: string) => {
    setErr(null);
    setMsg(null);
    try {
      await apiFetch(`/examination/sessions/${id}/transition`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setMsg(`Session transitioned to ${status}`);
      await qc.invalidateQueries({ queryKey: ['sessions-page'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Transition failed');
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await apiFetch('/examination/categories', {
        method: 'POST',
        body: JSON.stringify({ code: newCatCode, name: newCatName }),
      });
      setNewCatCode('');
      setNewCatName('');
      await qc.invalidateQueries({ queryKey: ['exam-categories'] });
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to add category');
    }
  };

  return (
    <AdminShell
      title="Examination Sessions & Categories"
      subtitle="Manage CTU examination cycles, approval states, and configurable exam categories"
    >
      {msg && (
        <div className="p-3 rounded-sm bg-success-container text-on-success-container text-body-md">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-sm bg-light-error-container text-light-on-error-container text-body-md">
          {err}
        </div>
      )}

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Session</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Category</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Dates</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Regs / Cards</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Status</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant text-right">Governance Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-light-on-surface-variant">
                  Loading sessions...
                </td>
              </tr>
            )}
            {(data?.sessions ?? []).map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <div className="font-title text-title-md">{s.name}</div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant">
                    {s.code} {s.circularNumber ? `• ${s.circularNumber}` : ''}
                  </div>
                </td>
                <td className="px-4 py-3 text-body-md">{s.category.name}</td>
                <td className="px-4 py-3 font-mono text-mono-sm">
                  {s.startDate} → {s.endDate}
                </td>
                <td className="px-4 py-3 font-mono text-mono-sm">
                  {s._count.registrations} / {s._count.admitCards}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={s.status} />
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  {s.status !== 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => transition(s.id, 'PUBLISHED')}
                      className="px-2.5 py-1 rounded-sm bg-success text-on-success font-label text-label-sm"
                    >
                      Publish
                    </button>
                  )}
                  {s.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => transition(s.id, 'SUSPENDED')}
                      className="px-2.5 py-1 rounded-sm bg-warning text-on-warning font-label text-label-sm"
                    >
                      Suspend
                    </button>
                  )}
                  {s.status !== 'UNDER_REVIEW' && (
                    <button
                      type="button"
                      onClick={() => transition(s.id, 'UNDER_REVIEW')}
                      className="px-2.5 py-1 rounded-sm border border-light-outline-variant font-label text-label-sm"
                    >
                      Mark Review
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Configurable Examination Categories */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
        <h2 className="font-headline text-headline-sm">Configurable Examination Categories</h2>
        <div className="flex flex-wrap gap-2">
          {(catData?.categories ?? []).map((c) => (
            <span
              key={c.id}
              className="px-3 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm"
            >
              {c.name} <span className="font-mono text-xs text-light-on-surface-variant">({c.code})</span>
            </span>
          ))}
        </div>
        <form onSubmit={addCategory} className="flex flex-wrap items-end gap-3 pt-2 border-t border-light-outline-variant">
          <div>
            <label className="font-label text-label-sm block">Category Code</label>
            <input
              required
              value={newCatCode}
              onChange={(e) => setNewCatCode(e.target.value)}
              placeholder="RE_EVAL"
              className="mt-1 rounded-sm border border-light-outline px-3 py-1.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="font-label text-label-sm block">Category Name</label>
            <input
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Re-evaluation Special"
              className="mt-1 rounded-sm border border-light-outline px-3 py-1.5 text-sm min-w-[240px]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
          >
            Add Category
          </button>
        </form>
      </section>
    </AdminShell>
  );
}
