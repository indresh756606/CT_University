import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';

interface StudentListRow {
  id: string;
  enrollmentNumber: string;
  rollNumber: string | null;
  fullName: string;
  semesterLabel: string;
  school: { id: string; name: string; code: string };
  programme: { id: string; name: string; code: string };
  photos: Array<{ id: string; status: string }>;
  registrations: Array<{
    id: string;
    eligibilityStatus: string;
    session: { id: string; code: string; name: string };
  }>;
}

export function StudentsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideCode, setOverrideCode] = useState('COE_PROVISIONAL_CLEARANCE');
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['students', q],
    queryFn: () =>
      apiFetch<{ total: number; students: StudentListRow[] }>(
        `/students?q=${encodeURIComponent(q)}`
      ),
  });

  const { data: detailData, refetch: refetchDetail } = useQuery({
    queryKey: ['student-detail', selectedId],
    queryFn: () =>
      apiFetch<{
        student: Omit<StudentListRow, 'registrations'> & {
          fatherName?: string;
          dob?: string;
          registrations: Array<{
            id: string;
            eligibilityStatus: string;
            eligibilityReasonCode?: string;
            session: { id: string; code: string; name: string };
            papers: Array<{ paperCode: string; paperTitle: string; examDate: string }>;
          }>;
        };
      }>(`/students/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const handleOverride = async (registrationId: string, status: 'ELIGIBLE' | 'INELIGIBLE' | 'OVERRIDDEN') => {
    setActionErr(null);
    setActionMsg(null);
    try {
      await apiFetch('/eligibility/override', {
        method: 'POST',
        body: JSON.stringify({
          registrationId,
          status,
          reasonCode: overrideCode,
          reason: overrideReason || 'Authorized Examination Department clearance decision',
        }),
      });
      setActionMsg('Eligibility status updated and logged to audit trail.');
      setOverrideReason('');
      await refetchDetail();
      await qc.invalidateQueries({ queryKey: ['students'] });
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : 'Override failed');
    }
  };

  const handleGenerateIndividual = async (studentId: string, sessionId: string) => {
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await apiFetch<{ admitCard: { id: string; filename: string } }>(
        '/admit-cards/generate',
        {
          method: 'POST',
          body: JSON.stringify({ studentId, sessionId }),
        }
      );
      setActionMsg(`Generated draft PDF: ${res.admitCard.filename}`);
      await refetchDetail();
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : 'Generation failed');
    }
  };

  return (
    <AdminShell
      title="Student Records & Eligibility"
      subtitle="Search CTU students, inspect photo & paper registrations, record authorized eligibility overrides, and generate individual cards"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 min-w-[260px]">
          <span className="material-symbols-outlined text-light-on-surface-variant">search</span>
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by Enrollment No., Roll No., or Student Name..."
            className="w-full rounded-sm border border-light-outline px-3 py-2 text-body-md"
          />
        </div>
        <span className="text-body-sm text-light-on-surface-variant font-mono">
          {data?.total ?? 0} records in scope
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Enrollment / Roll</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Student</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Programme</th>
                <th className="px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant">Photo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-light-on-surface-variant">
                    Loading student records...
                  </td>
                </tr>
              )}
              {(data?.students ?? []).map((st) => (
                <tr
                  key={st.id}
                  onClick={() => setSelectedId(st.id)}
                  className={`cursor-pointer hover:bg-light-surface-container-low ${
                    selectedId === st.id ? 'bg-light-surface-variant/40' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="font-mono text-mono-sm font-semibold">{st.enrollmentNumber}</div>
                    <div className="font-mono text-xs text-light-on-surface-variant">
                      {st.rollNumber || '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-title text-title-md">{st.fullName}</div>
                    <div className="text-body-sm text-light-on-surface-variant">{st.school.name}</div>
                  </td>
                  <td className="px-4 py-3 text-body-md">
                    {st.programme.code} • {st.semesterLabel}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={st.photos[0]?.status ?? 'MISSING'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Detail Panel */}
        <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
          {!selectedId || !detailData?.student ? (
            <div className="py-12 text-center text-body-md text-light-on-surface-variant">
              Select a student record to view details, eligibility controls, and individual PDF generation.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-light-outline-variant pb-4">
                <div>
                  <h2 className="font-headline text-headline-sm">{detailData.student.fullName}</h2>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant">
                    {detailData.student.enrollmentNumber} • Roll: {detailData.student.rollNumber || 'N/A'}
                  </div>
                  <div className="text-body-sm text-light-on-surface-variant mt-1">
                    {detailData.student.school.name} • {detailData.student.programme.name}
                  </div>
                </div>
                {detailData.student.photos[0] && (
                  <img
                    src={`/api/v1/students/${detailData.student.id}/photo-image`}
                    alt="Student Portrait"
                    className="w-16 h-20 object-cover rounded-sm border border-light-outline-variant"
                  />
                )}
              </div>

              {actionMsg && (
                <div className="p-3 rounded-sm bg-success-container text-on-success-container text-body-sm">
                  {actionMsg}
                </div>
              )}
              {actionErr && (
                <div className="p-3 rounded-sm bg-light-error-container text-light-on-error-container text-body-sm">
                  {actionErr}
                </div>
              )}

              <div className="flex flex-col gap-3">
                <h3 className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Session Registrations &amp; Eligibility
                </h3>
                {detailData.student.registrations.map((reg) => (
                  <div
                    key={reg.id}
                    className="p-3.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-md">{reg.session.name}</span>
                      <StatusBadge status={reg.eligibilityStatus} />
                    </div>
                    <div className="text-body-sm text-light-on-surface-variant">
                      {reg.papers.length} registered paper(s)
                      {reg.eligibilityReasonCode ? ` • Code: ${reg.eligibilityReasonCode}` : ''}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleGenerateIndividual(detailData.student.id, reg.session.id)}
                        className="px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm"
                      >
                        Generate Individual PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOverride(reg.id, 'OVERRIDDEN')}
                        className="px-3 py-1.5 rounded-sm border border-light-outline-variant bg-white font-label text-label-sm"
                      >
                        Override → Eligible
                      </button>
                    </div>
                  </div>
                ))}

                <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-2">
                  <label className="font-label text-label-sm">Override Reason Code &amp; Audit Note</label>
                  <input
                    value={overrideCode}
                    onChange={(e) => setOverrideCode(e.target.value)}
                    placeholder="Reason Code"
                    className="rounded-sm border border-light-outline px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Official justification for eligibility override..."
                    className="rounded-sm border border-light-outline px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
