import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface BulkZipResult {
  dryRun: boolean;
  totalScanned: number;
  matchedCount: number;
  unmatchedCount: number;
  duplicateCount: number;
  invalidCount: number;
  entries: Array<{
    entryName: string;
    identifierKey: string;
    status: string;
    studentName?: string;
    reason?: string;
  }>;
}

export function PhotosPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['students-photos-list'],
    queryFn: () =>
      apiFetch<{
        students: Array<{
          id: string;
          enrollmentNumber: string;
          fullName: string;
          school: { name: string };
          photos: Array<{ id: string; status: string }>;
        }>;
      }>('/students?pageSize=100'),
  });

  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipResult, setZipResult] = useState<BulkZipResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const runZipScan = async (dryRun: boolean) => {
    if (!zipFile) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const form = new FormData();
      form.append('zipFile', zipFile);
      form.append('dryRun', String(dryRun));
      const res = await apiFetch<BulkZipResult>('/photos/bulk-zip', {
        method: 'POST',
        body: form,
      });
      setZipResult(res);
      if (!dryRun) {
        setMsg(`Committed ${res.matchedCount} matched student photos privately.`);
        await qc.invalidateQueries({ queryKey: ['students-photos-list'] });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Bulk ZIP processing failed');
    } finally {
      setBusy(false);
    }
  };

  const handleIndividualUpload = async (studentId: string, file: File) => {
    setErr(null);
    setMsg(null);
    const form = new FormData();
    form.append('photo', file);
    try {
      await apiFetch(`/students/${studentId}/photos`, { method: 'POST', body: form });
      setMsg('Student photograph processed (EXIF stripped, resized 300x360) and saved privately.');
      await qc.invalidateQueries({ queryKey: ['students-photos-list'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Photo upload failed');
    }
  };

  const handleApprovePhoto = async (photoId: string, status: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/photos/${photoId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await qc.invalidateQueries({ queryKey: ['students-photos-list'] });
  };

  return (
    <AdminShell
      title="Student Photograph Management"
      subtitle="Private passport photo repository with EXIF stripping, individual approval, and bulk ZIP matching by Enrollment Number"
    >
      {err && (
        <div className="p-3.5 rounded-sm bg-light-error-container text-light-on-error-container">
          {err}
        </div>
      )}
      {msg && (
        <div className="p-3.5 rounded-sm bg-success-container text-on-success-container">
          {msg}
        </div>
      )}

      {/* Bulk ZIP Upload Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-sm">Bulk ZIP Photo Matching</h2>
            <p className="text-body-sm text-light-on-surface-variant">
              Upload a ZIP archive containing images named by Enrollment Number (e.g. <code className="font-mono">CTU202600123.jpg</code> or <code className="font-mono">00260412.png</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".zip"
              onChange={(e) => {
                setZipFile(e.target.files?.[0] ?? null);
                setZipResult(null);
              }}
              className="text-sm"
            />
            <button
              type="button"
              disabled={!zipFile || busy}
              onClick={() => runZipScan(true)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant bg-white font-label text-label-lg disabled:opacity-50"
            >
              Dry-Run Match
            </button>
            {zipResult && zipResult.dryRun && zipResult.matchedCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runZipScan(false)}
                className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Commit {zipResult.matchedCount} Matched Photos
              </button>
            )}
          </div>
        </div>

        {zipResult && (
          <div className="flex flex-col gap-3 pt-3 border-t border-light-outline-variant">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-sm bg-success-container/50">
                <div className="text-xs uppercase font-label">Matched</div>
                <div className="font-headline text-headline-md text-success">{zipResult.matchedCount}</div>
              </div>
              <div className="p-3 rounded-sm bg-warning-container/50">
                <div className="text-xs uppercase font-label">Unmatched</div>
                <div className="font-headline text-headline-md text-warning">{zipResult.unmatchedCount}</div>
              </div>
              <div className="p-3 rounded-sm bg-light-error-container/50">
                <div className="text-xs uppercase font-label">Duplicates</div>
                <div className="font-headline text-headline-md text-light-error">{zipResult.duplicateCount}</div>
              </div>
              <div className="p-3 rounded-sm bg-light-error-container/50">
                <div className="text-xs uppercase font-label">Invalid</div>
                <div className="font-headline text-headline-md text-light-error">{zipResult.invalidCount}</div>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto border border-light-outline-variant rounded-sm">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-3 py-2 font-label text-label-sm">File</th>
                    <th className="px-3 py-2 font-label text-label-sm">Key</th>
                    <th className="px-3 py-2 font-label text-label-sm">Student / Note</th>
                    <th className="px-3 py-2 font-label text-label-sm">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {zipResult.entries.map((entry, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-mono text-xs">{entry.entryName}</td>
                      <td className="px-3 py-2 font-mono text-xs">{entry.identifierKey}</td>
                      <td className="px-3 py-2">{entry.studentName ?? entry.reason}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={entry.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Student Photos Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data?.students ?? []).map((st) => {
          const photo = st.photos[0];
          return (
            <div
              key={st.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex items-center gap-4"
            >
              <div className="w-20 h-24 shrink-0 rounded-sm border border-light-outline-variant bg-light-surface-container-low overflow-hidden flex items-center justify-center">
                {photo ? (
                  <img
                    src={`/api/v1/students/${st.id}/photo-image?pid=${photo.id}`}
                    alt={st.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-light-on-surface-variant text-[28px]">
                    person_off
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="font-title text-title-md truncate">{st.fullName}</div>
                <div className="font-mono text-mono-sm text-light-on-surface-variant">
                  {st.enrollmentNumber}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={photo?.status ?? 'MISSING'} />
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="cursor-pointer text-label-sm font-label text-light-secondary hover:underline">
                    Upload/Replace
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleIndividualUpload(st.id, f);
                      }}
                      className="hidden"
                    />
                  </label>
                  {photo && photo.status === 'PENDING_REVIEW' && (
                    <button
                      type="button"
                      onClick={() => handleApprovePhoto(photo.id, 'APPROVED')}
                      className="text-label-sm font-label text-success hover:underline"
                    >
                      Approve
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </AdminShell>
  );
}
