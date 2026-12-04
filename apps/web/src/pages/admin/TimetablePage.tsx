import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface TimetableResponse {
  registrations: Array<{
    id: string;
    semesterLabel: string;
    student: {
      id: string;
      enrollmentNumber: string;
      fullName: string;
      school: { name: string };
      programme: { code: string };
    };
    papers: Array<{
      id: string;
      paperCode: string;
      paperTitle: string;
      examDate: string;
      startTime: string;
      endTime: string;
      paperType: string;
      venueRoom: string | null;
    }>;
  }>;
  conflicts: {
    totalRegistrations: number;
    conflictCount: number;
    errorCount: number;
    warningCount: number;
    conflicts: Array<{
      type: string;
      severity: string;
      enrollmentNumber: string;
      studentName: string;
      paperCode?: string;
      message: string;
    }>;
  };
}

export function TimetablePage() {
  const qc = useQueryClient();
  const { data: sessionsData } = useQuery({
    queryKey: ['sessions-list'],
    queryFn: () =>
      apiFetch<{
        sessions: Array<{ id: string; code: string; name: string; timetableVersion: number }>;
      }>('/examination/sessions'),
  });

  const [sessionId, setSessionId] = useState('');
  const activeSessionId = sessionId || sessionsData?.sessions[0]?.id || '';
  const activeSession = sessionsData?.sessions.find((s) => s.id === activeSessionId);

  const { data, isLoading } = useQuery({
    queryKey: ['timetable', activeSessionId],
    queryFn: () => apiFetch<TimetableResponse>(`/examination/sessions/${activeSessionId}/timetable`),
    enabled: Boolean(activeSessionId),
  });

  const [regId, setRegId] = useState('');
  const [paperCode, setPaperCode] = useState('');
  const [paperTitle, setPaperTitle] = useState('');
  const [examDate, setExamDate] = useState('2026-12-23');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [paperType, setPaperType] = useState<'THEORY' | 'PRACTICAL'>('THEORY');
  const [venueRoom, setVenueRoom] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const handleApproveTimetable = async () => {
    if (!activeSessionId) return;
    await apiFetch(`/examination/sessions/${activeSessionId}/timetable/approve`, {
      method: 'POST',
    });
    setMsg('Timetable approved and version incremented.');
    await qc.invalidateQueries({ queryKey: ['sessions-list'] });
    await qc.invalidateQueries({ queryKey: ['timetable', activeSessionId] });
  };

  const handleAddPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetReg = regId || data?.registrations[0]?.id;
    if (!targetReg) return;
    await apiFetch(`/examination/registrations/${targetReg}/papers`, {
      method: 'POST',
      body: JSON.stringify({
        paperCode,
        paperTitle,
        examDate,
        startTime,
        endTime,
        paperType,
        venueRoom,
      }),
    });
    setPaperCode('');
    setPaperTitle('');
    setMsg('Paper added and conflict analyzer refreshed.');
    await qc.invalidateQueries({ queryKey: ['timetable', activeSessionId] });
  };

  return (
    <AdminShell
      title="Timetable & Paper Conflict Analysis"
      subtitle="Inspect registered student papers, detect overlapping slots or duplicate paper codes, and approve timetable versions"
      actions={
        <div className="flex items-center gap-3">
          <select
            value={activeSessionId}
            onChange={(e) => setSessionId(e.target.value)}
            className="rounded-sm border border-light-outline px-3 py-2 text-body-md bg-white"
          >
            {(sessionsData?.sessions ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (Timetable v{s.timetableVersion})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleApproveTimetable}
            className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
          >
            Approve Timetable (v{activeSession?.timetableVersion ?? 1})
          </button>
        </div>
      }
    >
      {msg && (
        <div className="p-3 rounded-sm bg-success-container text-on-success-container text-body-md">
          {msg}
        </div>
      )}

      {/* Conflict Summary */}
      {data && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4">
            <div className="font-label text-label-sm uppercase text-light-on-surface-variant">
              Registrations Checked
            </div>
            <div className="font-headline text-headline-md mt-1">
              {data.conflicts.totalRegistrations}
            </div>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4">
            <div className="font-label text-label-sm uppercase text-light-on-surface-variant">
              Timetable Errors
            </div>
            <div className="font-headline text-headline-md text-light-error mt-1">
              {data.conflicts.errorCount}
            </div>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4">
            <div className="font-label text-label-sm uppercase text-light-on-surface-variant">
              Advisory Warnings
            </div>
            <div className="font-headline text-headline-md text-warning mt-1">
              {data.conflicts.warningCount}
            </div>
          </div>
        </section>
      )}

      {/* Conflict Report Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-light-outline-variant bg-light-surface-container-low">
          <h2 className="font-headline text-headline-sm">Conflict Report</h2>
        </div>
        {data && data.conflicts.conflicts.length === 0 ? (
          <div className="p-5 text-body-md text-on-success-container bg-success-container/40">
            No timetable slot overlaps, duplicate paper codes, or missing schedules detected for this session.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-4 py-2.5 font-label text-label-sm uppercase">Enrollment</th>
                <th className="px-4 py-2.5 font-label text-label-sm uppercase">Student</th>
                <th className="px-4 py-2.5 font-label text-label-sm uppercase">Conflict</th>
                <th className="px-4 py-2.5 font-label text-label-sm uppercase">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {(data?.conflicts.conflicts ?? []).map((c, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-2.5 font-mono text-mono-sm">{c.enrollmentNumber}</td>
                  <td className="px-4 py-2.5">{c.studentName}</td>
                  <td className="px-4 py-2.5 text-body-md">{c.message}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={c.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Add Paper Entry */}
      {data && data.registrations.length > 0 && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5">
          <h2 className="font-headline text-headline-sm mb-3">Add Paper Entry to Student Registration</h2>
          <form onSubmit={handleAddPaper} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={regId || data.registrations[0]?.id || ''}
              onChange={(e) => setRegId(e.target.value)}
              className="rounded-sm border border-light-outline px-3 py-2 text-sm"
            >
              {data.registrations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.student.enrollmentNumber} — {r.student.fullName}
                </option>
              ))}
            </select>
            <input
              required
              value={paperCode}
              onChange={(e) => setPaperCode(e.target.value)}
              placeholder="Paper Code (e.g. CS-504)"
              className="rounded-sm border border-light-outline px-3 py-2 font-mono text-sm"
            />
            <input
              required
              value={paperTitle}
              onChange={(e) => setPaperTitle(e.target.value)}
              placeholder="Paper Title"
              className="rounded-sm border border-light-outline px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="rounded-sm border border-light-outline px-3 py-2 text-sm"
            />
            <input
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              placeholder="Start HH:mm"
              className="rounded-sm border border-light-outline px-3 py-2 font-mono text-sm"
            />
            <input
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              placeholder="End HH:mm"
              className="rounded-sm border border-light-outline px-3 py-2 font-mono text-sm"
            />
            <select
              value={paperType}
              onChange={(e) => setPaperType(e.target.value as 'THEORY' | 'PRACTICAL')}
              className="rounded-sm border border-light-outline px-3 py-2 text-sm"
            >
              <option value="THEORY">THEORY</option>
              <option value="PRACTICAL">PRACTICAL</option>
            </select>
            <div className="flex gap-2">
              <input
                value={venueRoom}
                onChange={(e) => setVenueRoom(e.target.value)}
                placeholder="Room / Venue"
                className="flex-1 rounded-sm border border-light-outline px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm"
              >
                Add
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Registered Papers Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Student</th>
              <th className="px-4 py-3 font-label text-label-sm uppercase">Registered Papers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {isLoading && (
              <tr>
                <td colSpan={2} className="px-4 py-6 text-center text-light-on-surface-variant">
                  Loading timetable...
                </td>
              </tr>
            )}
            {(data?.registrations ?? []).map((reg) => (
              <tr key={reg.id}>
                <td className="px-4 py-3 align-top min-w-[220px]">
                  <div className="font-mono text-mono-sm font-semibold">
                    {reg.student.enrollmentNumber}
                  </div>
                  <div className="font-title text-title-md">{reg.student.fullName}</div>
                  <div className="text-body-sm text-light-on-surface-variant">
                    {reg.student.programme.code} • {reg.semesterLabel}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {reg.papers.map((p) => (
                      <div
                        key={p.id}
                        className="px-3 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-xs"
                      >
                        <span className="font-mono font-semibold">{p.paperCode}</span> • {p.paperTitle} •{' '}
                        <span className="font-mono">
                          {p.examDate} ({p.startTime}–{p.endTime})
                        </span>{' '}
                        • {p.paperType}
                      </div>
                    ))}
                    {reg.papers.length === 0 && (
                      <span className="text-body-sm text-warning">No papers mapped</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </AdminShell>
  );
}
