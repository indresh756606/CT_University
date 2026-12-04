import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface GenerationJobSummary {
  id: string;
  sessionId: string;
  status: string;
  totalItems: number;
  processedItems: number;
  successCount: number;
  failedCount: number;
  missingPhotoCount: number;
  blockedCount: number;
  createdAt: string;
  session: { code: string; name: string };
}

interface GenerationJobDetail extends GenerationJobSummary {
  items: Array<{
    id: string;
    enrollmentNo: string;
    studentName: string;
    status: string;
    errorCode: string | null;
    errorMessage: string | null;
    admitCardId: string | null;
    filename: string | null;
  }>;
}

export function BulkGenerationPage() {
  const qc = useQueryClient();
  const [sessionId, setSessionId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [folderExportStatus, setFolderExportStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { data: sessionsData } = useQuery({
    queryKey: ['sessions-list'],
    queryFn: () =>
      apiFetch<{ sessions: Array<{ id: string; code: string; name: string }> }>(
        '/examination/sessions'
      ),
  });
  const { data: tplData } = useQuery({
    queryKey: ['templates'],
    queryFn: () => apiFetch<{ templates: Array<{ id: string; name: string }> }>('/templates'),
  });
  const { data: schoolData } = useQuery({
    queryKey: ['schools'],
    queryFn: () =>
      apiFetch<{ schools: Array<{ id: string; name: string }> }>('/academic/schools'),
  });

  const { data: jobsData } = useQuery({
    queryKey: ['generation-jobs'],
    queryFn: () => apiFetch<{ jobs: GenerationJobSummary[] }>('/generation-jobs'),
    refetchInterval: 2500,
  });

  const activeJobId = selectedJobId || jobsData?.jobs[0]?.id || null;
  const { data: jobDetailData } = useQuery({
    queryKey: ['generation-job-detail', activeJobId],
    queryFn: () => apiFetch<{ job: GenerationJobDetail }>(`/generation-jobs/${activeJobId}`),
    enabled: Boolean(activeJobId),
    refetchInterval: 2000,
  });

  const effectiveSessionId = sessionId || sessionsData?.sessions[0]?.id || '';

  const startJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const res = await apiFetch<{ job: GenerationJobSummary }>('/generation-jobs', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: effectiveSessionId,
          templateId: templateId || undefined,
          schoolId: schoolId || undefined,
          onlyMissing,
          idempotencyKey: `job-${effectiveSessionId}-${Date.now()}`,
        }),
      });
      setSelectedJobId(res.job.id);
      await qc.invalidateQueries({ queryKey: ['generation-jobs'] });
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to enqueue job');
    }
  };

  const retryJob = async (jobId: string) => {
    await apiFetch(`/generation-jobs/${jobId}/retry`, { method: 'POST' });
    await qc.invalidateQueries({ queryKey: ['generation-jobs'] });
    await qc.invalidateQueries({ queryKey: ['generation-job-detail', jobId] });
  };

  const cancelJob = async (jobId: string) => {
    await apiFetch(`/generation-jobs/${jobId}/cancel`, { method: 'POST' });
    await qc.invalidateQueries({ queryKey: ['generation-jobs'] });
  };

  const handleLocalFolderExport = async (job: GenerationJobDetail) => {
    setFolderExportStatus(null);
    const w = window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle>;
    };
    if (!w.showDirectoryPicker) {
      setFolderExportStatus(
        'Your browser does not support File System Access API folder selection. Please use the Download ZIP fallback.'
      );
      return;
    }
    try {
      const dirHandle = await w.showDirectoryPicker({ mode: 'readwrite' });
      const succeeded = job.items.filter((i) => i.status === 'SUCCEEDED' && i.admitCardId);
      let written = 0;
      let failed = 0;
      for (const item of succeeded) {
        try {
          const resp = await fetch(`/api/v1/admit-cards/${item.admitCardId}/download`, {
            credentials: 'include',
          });
          if (!resp.ok) throw new Error('Download failed');
          const blob = await resp.blob();
          const filename = item.filename || `${item.enrollmentNo}.pdf`;
          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
          written++;
        } catch {
          failed++;
        }
      }
      setFolderExportStatus(
        `Folder export complete: ${written} PDF(s) confirmed written to selected folder, ${failed} failed.`
      );
    } catch (e) {
      setFolderExportStatus(
        e instanceof Error && e.name === 'AbortError'
          ? 'Folder selection cancelled by user.'
          : 'Unable to write to local folder. Use Download ZIP fallback.'
      );
    }
  };

  const detail = jobDetailData?.job;

  return (
    <AdminShell
      title="Bulk Admit Card Generation"
      subtitle="Asynchronous background PDF queue with partial-failure resilience, retry, ZIP archive, and local folder export"
    >
      {err && (
        <div className="p-3 rounded-sm bg-light-error-container text-light-on-error-container">
          {err}
        </div>
      )}

      {/* Launcher */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6">
        <h2 className="font-headline text-headline-sm mb-4">Launch Bulk Generation Job</h2>
        <form onSubmit={startJob} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="font-label text-label-sm block mb-1">Session</label>
            <select
              value={effectiveSessionId}
              onChange={(e) => setSessionId(e.target.value)}
              className="w-full rounded-sm border border-light-outline px-3 py-2 text-sm bg-white"
            >
              {(sessionsData?.sessions ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm block mb-1">Template</label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full rounded-sm border border-light-outline px-3 py-2 text-sm bg-white"
            >
              <option value="">Session Default Template</option>
              {(tplData?.templates ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm block mb-1">School Filter</label>
            <select
              value={schoolId}
              onChange={(e) => setSchoolId(e.target.value)}
              className="w-full rounded-sm border border-light-outline px-3 py-2 text-sm bg-white"
            >
              <option value="">All Schools</option>
              {(schoolData?.schools ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 py-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMissing}
              onChange={(e) => setOnlyMissing(e.target.checked)}
            />
            <span>Only missing cards</span>
          </label>

          <button
            type="submit"
            className="px-5 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            Start Queue Job
          </button>
        </form>
      </section>

      {/* Jobs History & Selected Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low">
            <h2 className="font-headline text-headline-sm">Generation Jobs</h2>
          </div>
          <ul className="divide-y divide-light-outline-variant">
            {(jobsData?.jobs ?? []).length === 0 ? (
              <li className="p-6 text-center text-body-md text-light-on-surface-variant">
                No generation jobs queued yet.
              </li>
            ) : (
              (jobsData?.jobs ?? []).map((j) => (
                <li
                  key={j.id}
                  onClick={() => setSelectedJobId(j.id)}
                  className={`p-4 cursor-pointer hover:bg-light-surface-container-low flex items-center justify-between gap-3 ${
                    activeJobId === j.id ? 'bg-light-surface-variant/40' : ''
                  }`}
                >
                  <div>
                    <div className="font-title text-title-md">{j.session.name}</div>
                    <div className="text-body-sm text-light-on-surface-variant font-mono">
                      {j.processedItems}/{j.totalItems} processed • {j.successCount} ok •{' '}
                      {j.failedCount + j.blockedCount} blocked/failed
                    </div>
                  </div>
                  <StatusBadge status={j.status} />
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
          {!detail ? (
            <div className="py-12 text-center text-light-on-surface-variant">
              Select a generation job to inspect progress, item results, and export options.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant pb-4">
                <div>
                  <h2 className="font-headline text-headline-sm">
                    {detail.session.name} ({detail.session.code})
                  </h2>
                  <div className="text-body-sm text-light-on-surface-variant font-mono">
                    Job ID: {detail.id.slice(0, 8)} • {detail.processedItems}/{detail.totalItems} processed
                  </div>
                </div>
                <StatusBadge status={detail.status} />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/api/v1/generation-jobs/${detail.id}/export`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">folder_zip</span>
                  Download ZIP + Report
                </a>
                <button
                  type="button"
                  onClick={() => handleLocalFolderExport(detail)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-light-outline-variant bg-white font-label text-label-sm hover:bg-light-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[16px]">drive_folder_upload</span>
                  Save PDFs to Local Folder
                </button>
                <a
                  href={`/api/v1/generation-jobs/${detail.id}/report`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-light-outline-variant bg-white font-label text-label-sm hover:bg-light-surface-container-low"
                >
                  Download CSV Report
                </a>
                {(detail.failedCount > 0 || detail.blockedCount > 0) && (
                  <button
                    type="button"
                    onClick={() => retryJob(detail.id)}
                    className="px-3.5 py-2 rounded-sm bg-warning text-on-warning font-label text-label-sm"
                  >
                    Retry Failed/Blocked
                  </button>
                )}
                {detail.status === 'PROCESSING' && (
                  <button
                    type="button"
                    onClick={() => cancelJob(detail.id)}
                    className="px-3.5 py-2 rounded-sm bg-light-error text-light-on-error font-label text-label-sm"
                  >
                    Cancel Job
                  </button>
                )}
              </div>

              {folderExportStatus && (
                <div className="p-3 rounded-sm bg-info-container text-on-info-container text-body-sm">
                  {folderExportStatus}
                </div>
              )}

              {/* Per-Student Item Table */}
              <div className="max-h-80 overflow-y-auto border border-light-outline-variant rounded-sm">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th className="px-3 py-2 font-label text-label-sm">Enrollment</th>
                      <th className="px-3 py-2 font-label text-label-sm">Student</th>
                      <th className="px-3 py-2 font-label text-label-sm">Status</th>
                      <th className="px-3 py-2 font-label text-label-sm">File / Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {detail.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-mono text-xs">{item.enrollmentNo}</td>
                        <td className="px-3 py-2">{item.studentName}</td>
                        <td className="px-3 py-2">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-3 py-2 text-xs text-light-on-surface-variant">
                          {item.filename ?? item.errorMessage ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
