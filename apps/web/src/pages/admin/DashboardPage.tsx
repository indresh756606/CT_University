import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface DashboardResponse {
  kpis: {
    activeSessions: number;
    publishedSessions: number;
    underReviewSessions: number;
    draftSessions: number;
    eligibleStudents: number;
    cardsGenerated: number;
    missingPhotos: number;
    timetableConflicts: number;
    schoolCount: number;
  };
  sessions: Array<{
    id: string;
    code: string;
    name: string;
    startDate: string;
    endDate: string;
    status: string;
    category: { name: string };
    _count: { registrations: number; admitCards: number };
  }>;
  recentJobs: Array<{
    id: string;
    status: string;
    totalItems: number;
    successCount: number;
    failedCount: number;
    missingPhotoCount: number;
    createdAt: string;
    session: { code: string; name: string };
  }>;
  recentAudits: Array<{
    id: string;
    actorName: string;
    action: string;
    entityType: string;
    createdAt: string;
  }>;
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const [showNewModal, setShowNewModal] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<DashboardResponse>('/dashboard'),
  });

  const { data: catData } = useQuery({
    queryKey: ['exam-categories'],
    queryFn: () =>
      apiFetch<{ categories: Array<{ id: string; name: string }> }>('/examination/categories'),
  });

  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newYear, setNewYear] = useState('2026-27');
  const [newCatId, setNewCatId] = useState('');
  const [newStart, setNewStart] = useState('2027-01-15');
  const [newEnd, setNewEnd] = useState('2027-01-30');
  const [createErr, setCreateErr] = useState<string | null>(null);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    try {
      await apiFetch('/examination/sessions', {
        method: 'POST',
        body: JSON.stringify({
          code: newCode,
          name: newName,
          academicYear: newYear,
          categoryId: newCatId || catData?.categories[0]?.id,
          startDate: newStart,
          endDate: newEnd,
        }),
      });
      setShowNewModal(false);
      setNewCode('');
      setNewName('');
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Unable to create session');
    }
  };

  const kpis = data?.kpis;
  const completionPct =
    kpis && kpis.eligibleStudents > 0
      ? ((kpis.cardsGenerated / kpis.eligibleStudents) * 100).toFixed(1)
      : '0.0';

  return (
    <AdminShell
      title="Examination Operations Dashboard"
      subtitle="Academic Year 2026–27 • Odd Semester Cycle"
      actions={
        <>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface">
            <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
            SmartExam Export Connected
          </span>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">New Exam Session</span>
          </button>
        </>
      }
    >
      {isLoading && (
        <div className="p-8 text-center text-light-on-surface-variant">
          Loading examination metrics...
        </div>
      )}

      {error && (
        <div className="p-4 rounded-sm bg-light-error-container text-light-on-error-container">
          {error instanceof Error ? error.message : 'Failed to load dashboard'}
        </div>
      )}

      {data && kpis && (
        <>
          {/* Top KPI Row */}
          <section
            aria-label="Key examination metrics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5"
          >
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                Active Sessions
              </span>
              <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {kpis.activeSessions}
              </span>
              <span className="text-body-sm text-on-success-container">
                {kpis.publishedSessions} Published • {kpis.underReviewSessions} Under Review • {kpis.draftSessions} Draft
              </span>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                Eligible Students
              </span>
              <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {kpis.eligibleStudents.toLocaleString()}
              </span>
              <span className="text-body-sm text-light-on-surface-variant">
                Across {kpis.schoolCount} CTU Academic Schools
              </span>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                Cards Generated
              </span>
              <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {kpis.cardsGenerated.toLocaleString()}
              </span>
              <span className="text-body-sm text-light-on-surface-variant">
                {completionPct}% completion rate
              </span>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                Pending Blockers
              </span>
              <span className="font-headline text-display-lg text-light-primary tabular-nums">
                {kpis.missingPhotos + kpis.timetableConflicts}
              </span>
              <span className="text-body-sm text-on-warning-container">
                {kpis.missingPhotos} Missing Photos • {kpis.timetableConflicts} Timetable Conflicts
              </span>
            </article>
          </section>

          {/* Examination Sessions Lifecycle Table */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Examination Sessions Lifecycle
              </h2>
              <Link
                to="/admin/sessions"
                className="text-label-lg font-label text-light-secondary hover:underline"
              >
                Manage All Sessions
              </Link>
            </div>

            <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-light-on-surface-variant min-w-[240px]">
                      <span className="font-label text-label-sm uppercase">Session</span>
                    </th>
                    <th scope="col" className="px-4 py-3 text-light-on-surface-variant">
                      <span className="font-label text-label-sm uppercase">Category</span>
                    </th>
                    <th scope="col" className="px-4 py-3 text-light-on-surface-variant">
                      <span className="font-label text-label-sm uppercase">Exam Window</span>
                    </th>
                    <th scope="col" className="px-4 py-3 text-light-on-surface-variant">
                      <span className="font-label text-label-sm uppercase">Generated</span>
                    </th>
                    <th scope="col" className="px-4 py-3 text-light-on-surface-variant">
                      <span className="font-label text-label-sm uppercase">Status</span>
                    </th>
                    <th scope="col" className="px-4 py-3 text-light-on-surface-variant text-right">
                      <span className="font-label text-label-sm uppercase">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {data.sessions.map((s) => (
                    <tr
                      key={s.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-light-on-surface">
                            {s.name}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant">
                            {s.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-body-md">{s.category.name}</span>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <span className="text-body-md">
                          {s.startDate} – {s.endDate}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <span className="font-mono text-mono-sm">
                          {s._count.registrations} / {s._count.admitCards}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {s.status === 'PUBLISHED' ? (
                          <Link
                            to={`/admin/repository?sessionId=${s.id}`}
                            className="text-label-lg font-label text-light-secondary hover:underline"
                          >
                            Repository
                          </Link>
                        ) : s.status === 'DRAFT' ? (
                          <Link
                            to="/admin/import"
                            className="text-label-lg font-label text-light-secondary hover:underline"
                          >
                            Import
                          </Link>
                        ) : (
                          <Link
                            to="/admin/sessions"
                            className="text-label-lg font-label text-light-secondary hover:underline"
                          >
                            Review
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bottom Two-Column: Recent Bulk Jobs & Recent Audit Trail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Recent Bulk Generation Jobs
                </h2>
                <Link to="/admin/bulk" className="text-label-sm font-label text-light-secondary hover:underline">
                  View All
                </Link>
              </div>
              {data.recentJobs.length === 0 ? (
                <p className="text-body-md text-light-on-surface-variant py-4">
                  No bulk generation jobs executed yet. Launch one from Bulk Generation.
                </p>
              ) : (
                <ul className="divide-y divide-light-outline-variant">
                  {data.recentJobs.map((job) => (
                    <li key={job.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-light-on-surface">
                          {job.session.name} ({job.session.code})
                        </span>
                        <span className="text-body-sm text-light-on-surface-variant tabular-nums">
                          {job.successCount} generated • {job.failedCount} failed • {job.missingPhotoCount} missing photos
                        </span>
                      </div>
                      <StatusBadge status={job.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Recent Audit Trail
                </h2>
                <Link to="/admin/audit" className="text-label-sm font-label text-light-secondary hover:underline">
                  Full Log
                </Link>
              </div>
              <ul className="divide-y divide-light-outline-variant">
                {data.recentAudits.map((aud) => (
                  <li key={aud.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="text-body-md text-light-on-surface">
                        <strong className="font-semibold">{aud.action}</strong> ({aud.entityType})
                      </span>
                      <span className="text-body-sm text-light-on-surface-variant tabular-nums">
                        By {aud.actorName} • {new Date(aud.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      {aud.id.slice(0, 8)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      {/* New Session Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-w-lg w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-lg">
            <h2 className="font-headline text-headline-sm">Create Examination Session</h2>
            {createErr && (
              <div className="mt-3 p-3 rounded-sm bg-light-error-container text-light-on-error-container text-body-sm">
                {createErr}
              </div>
            )}
            <form onSubmit={handleCreateSession} className="mt-4 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-label text-label-sm">Session Code</label>
                  <input
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="CTU-ST-2027-06"
                    className="mt-1 w-full rounded-sm border border-light-outline px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="font-label text-label-sm">Academic Year</label>
                  <input
                    required
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-light-outline px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="font-label text-label-sm">Session Title</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Summer Term — Jun 2027"
                  className="mt-1 w-full rounded-sm border border-light-outline px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-label text-label-sm">Examination Category</label>
                <select
                  value={newCatId || catData?.categories[0]?.id || ''}
                  onChange={(e) => setNewCatId(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-light-outline px-3 py-2 text-sm"
                >
                  {(catData?.categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-label text-label-sm">Start Date</label>
                  <input
                    type="date"
                    required
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-light-outline px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-label text-label-sm">End Date</label>
                  <input
                    type="date"
                    required
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-light-outline px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-sm border border-light-outline-variant text-label-lg font-label"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary text-label-lg font-label"
                >
                  Create Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
