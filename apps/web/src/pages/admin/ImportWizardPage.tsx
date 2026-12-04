import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface ImportBatch {
  id: string;
  originalName: string;
  fileFormat: string;
  selectedSheet: string | null;
  mode: string;
  status: string;
  sheetsJson: string;
  headersJson: string | null;
  fieldMappingJson: string | null;
  summaryJson: string | null;
  createdAt: string;
  session?: { id: string; code: string; name: string } | null;
}

interface ValidationIssue {
  rowNumber: number;
  enrollmentNo: string | null;
  studentName: string | null;
  severity: string;
  ruleCode: string;
  message: string;
}

const CANONICAL_LABELS: Array<{ key: string; label: string; required?: boolean }> = [
  { key: 'enrollmentNumber', label: 'Enrollment Number (String)', required: true },
  { key: 'rollNumber', label: 'Roll Number (String)' },
  { key: 'studentName', label: 'Student Name', required: true },
  { key: 'fatherName', label: 'Father / Guardian Name' },
  { key: 'dob', label: 'Date of Birth (YYYY-MM-DD)' },
  { key: 'school', label: 'CTU School' },
  { key: 'programme', label: 'Programme Master', required: true },
  { key: 'semester', label: 'Semester / Year' },
  { key: 'eligibilityStatus', label: 'Eligibility Status' },
];

export function ImportWizardPage() {
  const { data: sessionsData } = useQuery({
    queryKey: ['sessions-list'],
    queryFn: () =>
      apiFetch<{ sessions: Array<{ id: string; code: string; name: string }> }>(
        '/examination/sessions'
      ),
  });

  const { data: batchesData, refetch: refetchBatches } = useQuery({
    queryKey: ['import-batches'],
    queryFn: () => apiFetch<{ batches: ImportBatch[] }>('/imports'),
  });

  const [sessionId, setSessionId] = useState('');
  const [activeBatch, setActiveBatch] = useState<ImportBatch | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<'UPSERT_WITH_REVIEW' | 'CREATE_NEW' | 'UPDATE_EXISTING' | 'DRY_RUN'>('UPSERT_WITH_REVIEW');
  const [summary, setSummary] = useState<{
    rowsDetected: number;
    newValidRows: number;
    proposedUpdates: number;
    quarantinedErrors: number;
    flaggedWarnings: number;
    paperEntries: number;
    validTotal: number;
  } | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const effectiveSessionId = sessionId || sessionsData?.sessions[0]?.id || '';

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      if (effectiveSessionId) form.append('sessionId', effectiveSessionId);

      const res = await apiFetch<{
        batch: ImportBatch;
        sheets: string[];
        selectedSheet: string;
        headers: string[];
        suggestedMapping: Record<string, string>;
      }>('/imports/upload', { method: 'POST', body: form });

      setActiveBatch(res.batch);
      setSheets(res.sheets);
      setSelectedSheet(res.selectedSheet);
      setHeaders(res.headers);
      setMapping(res.suggestedMapping);
      setSummary(null);
      setIssues([]);

      // Immediately run dry-run validation
      const preview = await apiFetch<{
        summary: NonNullable<typeof summary>;
        issues: ValidationIssue[];
      }>(`/imports/${res.batch.id}/preview`, {
        method: 'POST',
        body: JSON.stringify({
          selectedSheet: res.selectedSheet,
          fieldMapping: res.suggestedMapping,
          mode,
          sessionId: effectiveSessionId || null,
        }),
      });
      setSummary(preview.summary);
      setIssues(preview.issues);
      await refetchBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSheetChange = async (sheetName: string) => {
    if (!activeBatch) return;
    setSelectedSheet(sheetName);
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{
        selectedSheet: string;
        headers: string[];
        suggestedMapping: Record<string, string>;
      }>(`/imports/${activeBatch.id}/inspect-sheet`, {
        method: 'POST',
        body: JSON.stringify({ sheetName }),
      });
      setHeaders(res.headers);
      setMapping(res.suggestedMapping);
      setSummary(null);
      setIssues([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sheet inspection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunDryRun = async () => {
    if (!activeBatch) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const preview = await apiFetch<{
        summary: NonNullable<typeof summary>;
        issues: ValidationIssue[];
      }>(`/imports/${activeBatch.id}/preview`, {
        method: 'POST',
        body: JSON.stringify({
          selectedSheet,
          fieldMapping: mapping,
          mode,
          sessionId: effectiveSessionId || null,
        }),
      });
      setSummary(preview.summary);
      setIssues(preview.issues);
      await refetchBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dry-run validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!activeBatch) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{
        created: number;
        updated: number;
        skipped: number;
        papersWritten: number;
      }>(`/imports/${activeBatch.id}/commit`, {
        method: 'POST',
        body: JSON.stringify({ sessionId: effectiveSessionId || null }),
      });
      setStatusMsg(
        `Import committed: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped, ${res.papersWritten} paper entries saved.`
      );
      await refetchBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Commit failed.');
    } finally {
      setBusy(false);
    }
  };

  const selectedSession = sessionsData?.sessions.find((s) => s.id === effectiveSessionId);

  return (
    <AdminShell
      title="XLSX / CSV Import & Validation"
      subtitle={
        selectedSession
          ? `Session: ${selectedSession.name} (${selectedSession.code})`
          : 'Select an examination session and upload an Excel or CSV workbook'
      }
      actions={
        activeBatch && (
          <>
            <a
              href={`/api/v1/imports/${activeBatch.id}/report`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-lg">Download Error CSV</span>
            </a>
            <button
              type="button"
              disabled={busy || !summary || mode === 'DRY_RUN' || summary.validTotal === 0}
              onClick={handleCommit}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container disabled:opacity-50"
            >
              <span className="font-label text-label-lg">
                Confirm Validated Import ({summary?.validTotal ?? 0} Rows)
              </span>
            </button>
          </>
        )
      }
    >
      {error && (
        <div className="p-3.5 rounded-sm bg-light-error-container text-light-on-error-container text-body-md">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-3.5 rounded-sm bg-success-container text-on-success-container text-body-md">
          {statusMsg}
        </div>
      )}

      {/* Upload & Session Bar */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Target Examination Session
            </label>
            <select
              value={effectiveSessionId}
              onChange={(e) => setSessionId(e.target.value)}
              className="rounded-sm border border-light-outline px-3 py-2 text-body-md bg-white"
            >
              {(sessionsData?.sessions ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Import Mode
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
              className="rounded-sm border border-light-outline px-3 py-2 text-body-md bg-white"
            >
              <option value="UPSERT_WITH_REVIEW">Upsert with Review</option>
              <option value="CREATE_NEW">Create New Only</option>
              <option value="UPDATE_EXISTING">Update Existing Only</option>
              <option value="DRY_RUN">Dry Run (Validate Only)</option>
            </select>
          </div>
        </div>

        <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container">
          <span className="material-symbols-outlined text-[18px]">upload_file</span>
          <span>{busy ? 'Processing...' : 'Upload .XLSX or .CSV'}</span>
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </section>

      {activeBatch && (
        <>
          {/* Uploaded Workbook & Mode Bar (Stitch Parity) */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="material-symbols-outlined text-[28px] text-light-primary" aria-hidden="true">
                table_view
              </span>
              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface">
                  {activeBatch.originalName}
                </span>
                <span className="text-body-sm text-light-on-surface-variant">
                  Worksheet:{' '}
                  <select
                    value={selectedSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="mx-1 rounded-sm border border-light-outline-variant px-2 py-0.5 text-body-sm bg-white font-semibold"
                  >
                    {sheets.map((sh) => (
                      <option key={sh} value={sh}>
                        {sh}
                      </option>
                    ))}
                  </select>{' '}
                  • Leading zeros preserved as strings
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRunDryRun}
                disabled={busy}
                className="px-3 py-1.5 rounded-sm border border-light-outline-variant text-label-sm font-label hover:bg-light-surface-container-low"
              >
                Re-run Dry-Run Validation
              </button>
              <span className="px-3 py-1 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                Dry-Run Validation Complete
              </span>
            </div>
          </section>

          {/* Validation Summary Counters */}
          {summary && (
            <section aria-label="Import validation counts" className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                  Rows Detected
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {summary.rowsDetected}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                  New / Valid
                </span>
                <span className="font-headline text-headline-md text-success tabular-nums">
                  {summary.newValidRows}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                  Proposed Updates
                </span>
                <span className="font-headline text-headline-md text-info tabular-nums">
                  {summary.proposedUpdates}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                  Quarantined Errors
                </span>
                <span className="font-headline text-headline-md text-light-error tabular-nums">
                  {summary.quarantinedErrors}
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                  Paper Entries
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {summary.paperEntries}
                </span>
              </div>
            </section>
          )}

          {/* Canonical Field Mapping */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Canonical Field Mapping
              </h2>
              <span className="text-body-sm text-light-on-surface-variant">
                Map source columns to canonical CTU fields • Repeating PAPER_1..PAPER_12 columns auto-detected
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CANONICAL_LABELS.map((field) => (
                <div
                  key={field.key}
                  className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1.5"
                >
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    {field.label} {field.required && <span className="text-light-error">*</span>}
                  </label>
                  <select
                    value={mapping[field.key] ?? ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [field.key]: e.target.value }))}
                    className="rounded-sm border border-light-outline-variant bg-white px-2.5 py-1.5 font-mono text-mono-sm"
                  >
                    <option value="">-- Unmapped --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>

          {/* Row-Level Issues Quarantine Table */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Validation Issues Requiring Review ({issues.length})
            </h2>
            <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Row #</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Enrollment No.</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Student Name</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Validation Rule</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {issues.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-body-md text-light-on-surface-variant">
                        No validation issues detected in this worksheet.
                      </td>
                    </tr>
                  ) : (
                    issues.map((issue, idx) => (
                      <tr key={`${issue.rowNumber}-${issue.ruleCode}-${idx}`}>
                        <td className="px-4 py-3 font-mono text-mono-sm tabular-nums">Row {issue.rowNumber}</td>
                        <td className="px-4 py-3 font-mono text-mono-sm">{issue.enrollmentNo ?? '—'}</td>
                        <td className="px-4 py-3 font-title text-title-md">{issue.studentName ?? '—'}</td>
                        <td className="px-4 py-3 text-body-md">{issue.message}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={issue.severity} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Import History */}
      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Recent Import Batches
        </h2>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">File Name</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Session</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Mode</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Status</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant text-right">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {(batchesData?.batches ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-body-md text-light-on-surface-variant">
                    No spreadsheets uploaded yet. Upload an .xlsx or .csv file above to begin dry-run validation.
                  </td>
                </tr>
              ) : (
                (batchesData?.batches ?? []).map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-title text-title-md">{b.originalName}</td>
                    <td className="px-4 py-3 text-body-md">{b.session?.name ?? 'Global'}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm">{b.mode}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={`/api/v1/imports/${b.id}/report`}
                        className="text-label-sm font-label text-light-secondary hover:underline"
                      >
                        Download CSV
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
