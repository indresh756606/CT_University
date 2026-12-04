import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { TemplateKey } from '@ctu/contracts';

export interface PreviewSnapshot {
  universityName: string;
  universityAddress: string;
  devDisclaimer: string;
  sessionCode: string;
  sessionName: string;
  academicYear: string;
  categoryName: string;
  student: {
    enrollmentNumber: string;
    rollNumber?: string | null;
    fullName: string;
    fatherName?: string | null;
    schoolName: string;
    programmeName: string;
    programmeCode: string;
    semesterLabel: string;
  };
  papers: Array<{
    paperCode: string;
    paperTitle: string;
    examDate: string;
    startTime: string;
    endTime: string;
    paperType: string;
    venueRoom?: string | null;
  }>;
  instructions: Array<{ title?: string | null; body: string }>;
  signatory: { name: string; designation: string };
  versions: {
    templateKey: TemplateKey;
    templateName: string;
    templateVersion: number;
    sessionVersion: number;
    timetableVersion: number;
    generatedAt: string;
  };
  qrVerifyUrl?: string;
}

const TEMPLATE_STYLES: Record<
  TemplateKey,
  { border: string; headerBg: string; headerText: string; accentText: string; tableHeader: string }
> = {
  CTU_CLASSIC_UNIVERSITY: {
    border: 'border-[#781F00]',
    headerBg: 'bg-[#FBF9F5]',
    headerText: 'text-[#781F00]',
    accentText: 'text-[#781F00]',
    tableHeader: 'bg-[#781F00] text-white',
  },
  CTU_MODERN_PROFESSIONAL: {
    border: 'border-[#004172]',
    headerBg: 'bg-[#004172]',
    headerText: 'text-white',
    accentText: 'text-[#004172]',
    tableHeader: 'bg-[#004172] text-white',
  },
  CTU_PREMIUM_ACADEMIC: {
    border: 'border-[#92400E]',
    headerBg: 'bg-[#781F00]',
    headerText: 'text-white',
    accentText: 'text-[#781F00]',
    tableHeader: 'bg-[#92400E] text-white',
  },
  CTU_MINIMAL_PRINT: {
    border: 'border-gray-900',
    headerBg: 'bg-white',
    headerText: 'text-gray-900',
    accentText: 'text-gray-900',
    tableHeader: 'bg-gray-900 text-white',
  },
  CTU_DETAILED_EXAM_SCHEDULE: {
    border: 'border-[#1E3A8A]',
    headerBg: 'bg-[#EFF6FF]',
    headerText: 'text-[#1E3A8A]',
    accentText: 'text-[#1E3A8A]',
    tableHeader: 'bg-[#1E3A8A] text-white',
  },
};

export function AdmitCardHtmlPreview({
  snapshot,
  photoUrl,
  overrideTemplateKey,
}: {
  snapshot: PreviewSnapshot;
  photoUrl?: string | null;
  overrideTemplateKey?: TemplateKey;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const key = overrideTemplateKey ?? snapshot.versions.templateKey;
  const theme = TEMPLATE_STYLES[key] ?? TEMPLATE_STYLES.CTU_CLASSIC_UNIVERSITY;

  useEffect(() => {
    if (!snapshot.qrVerifyUrl) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(snapshot.qrVerifyUrl, { width: 120, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [snapshot.qrVerifyUrl]);

  return (
    <div
      className={`bg-white border-2 ${theme.border} rounded-sm p-6 max-w-[794px] min-h-[1040px] flex flex-col justify-between mx-auto shadow-sm text-[#1B1C1A] print:shadow-none print:max-w-full print:min-h-[270mm]`}
    >
      <div>
      {/* Header */}
      <div
        className={`${theme.headerBg} ${theme.headerText} border ${theme.border} p-4 flex items-center gap-4`}
      >
        <img
          src="/assets/ctu-crest-placeholder.png"
          alt="CTU Crest"
          className="w-16 h-16 object-contain bg-white rounded-sm p-1 border border-black/10 shrink-0"
        />
        <div className="flex-1 text-center">
          <div className="font-headline text-xl font-bold tracking-wide">
            {snapshot.universityName}
          </div>
          <div className="text-xs opacity-90">{snapshot.universityAddress}</div>
          <div className="mt-1.5 font-title text-sm font-bold uppercase tracking-wider">
            Provisional Admit Card — {snapshot.categoryName}
          </div>
          <div className="text-xs opacity-90">
            {snapshot.sessionName} ({snapshot.sessionCode}) • {snapshot.academicYear}
          </div>
        </div>
      </div>

      {/* Candidate Details & Photo */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
        <div className="sm:col-span-9 grid grid-cols-2 gap-x-4 gap-y-2 text-sm border border-[#DEC0B7] p-3.5 rounded-sm bg-[#FBF9F5]">
          <div>
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              Enrollment Number
            </div>
            <div className="font-mono font-semibold">{snapshot.student.enrollmentNumber}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              University Roll No.
            </div>
            <div className="font-mono font-semibold">{snapshot.student.rollNumber || 'N/A'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              Candidate Name
            </div>
            <div className="font-semibold">{snapshot.student.fullName}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              Father / Guardian Name
            </div>
            <div>{snapshot.student.fatherName || '—'}</div>
          </div>
          <div className="col-span-2">
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              Academic School
            </div>
            <div>{snapshot.student.schoolName}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              Programme
            </div>
            <div>
              {snapshot.student.programmeName} ({snapshot.student.programmeCode})
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-[#57423C] font-semibold">
              Semester / Term
            </div>
            <div>{snapshot.student.semesterLabel}</div>
          </div>
        </div>

        <div className="sm:col-span-3 flex flex-col items-center">
          <div className="w-[115px] h-[138px] border border-[#8B716A] rounded-sm overflow-hidden bg-[#F5F3EF] flex items-center justify-center">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Candidate Passport Photo"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[11px] text-[#57423C] text-center px-2">
                Passport Photograph
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Papers Timetable */}
      <div className="mt-5">
        <h3 className={`font-headline text-sm font-bold uppercase mb-2 ${theme.accentText}`}>
          Registered Examination Schedule
        </h3>
        <div className="border border-[#DEC0B7] rounded-sm overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className={theme.tableHeader}>
              <tr>
                <th className="px-2.5 py-2">Date</th>
                <th className="px-2.5 py-2">Time</th>
                <th className="px-2.5 py-2">Paper Code</th>
                <th className="px-2.5 py-2">Subject / Paper Title</th>
                <th className="px-2.5 py-2">Type</th>
                <th className="px-2.5 py-2">Room / Venue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEC0B7]">
              {snapshot.papers.map((p, idx) => (
                <tr key={`${p.paperCode}-${idx}`} className={idx % 2 === 1 ? 'bg-[#F5F3EF]' : ''}>
                  <td className="px-2.5 py-2 font-mono">{p.examDate}</td>
                  <td className="px-2.5 py-2 font-mono">
                    {p.startTime}–{p.endTime}
                  </td>
                  <td className="px-2.5 py-2 font-mono font-semibold">{p.paperCode}</td>
                  <td className="px-2.5 py-2">{p.paperTitle}</td>
                  <td className="px-2.5 py-2">{p.paperType}</td>
                  <td className="px-2.5 py-2">{p.venueRoom || 'As Notified'}</td>
                </tr>
              ))}
              {snapshot.papers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-3 text-center text-[#57423C]">
                    No registered paper entries found for this session.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

        {/* QR & Signatory Block */}
        <div className="mt-6 pt-4 border-t border-[#DEC0B7] flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            {qrDataUrl && (
              <div className="flex flex-col items-center">
                <img src={qrDataUrl} alt="Admit Card QR Verification" className="w-20 h-20 border border-[#DEC0B7] p-0.5" />
                <span className="text-[10px] text-[#57423C] mt-0.5">Scan to verify status</span>
              </div>
            )}
          </div>

          <div className="text-center min-w-[200px]">
            <div className="h-10 border-b border-[#8B716A] mb-1 flex items-end justify-center text-[11px] italic text-[#57423C]">
              Authorized Digital Signatory Block
            </div>
            <div className="font-semibold text-sm">{snapshot.signatory.name}</div>
            <div className="text-xs text-[#57423C]">{snapshot.signatory.designation}</div>
          </div>
        </div>
      </div>

      {/* Bottom of Page: Important Examination Instructions + Version Footer */}
      <div className="mt-8 pt-4 border-t border-[#DEC0B7]">
        <h3 className={`font-headline text-xs font-bold uppercase mb-1.5 ${theme.accentText}`}>
          Important Examination Instructions
        </h3>
        <ol className="list-decimal list-inside space-y-1 text-xs text-[#1B1C1A]">
          {snapshot.instructions.map((inst, i) => (
            <li key={i}>
              {inst.title && <strong className="font-semibold">{inst.title}: </strong>}
              {inst.body}
            </li>
          ))}
        </ol>

        <div className="mt-4 pt-2 border-t border-dashed border-[#DEC0B7] text-[10px] text-[#57423C] text-center font-mono">
          Template: {snapshot.versions.templateName} v{snapshot.versions.templateVersion} • Session v{snapshot.versions.sessionVersion} • Timetable v{snapshot.versions.timetableVersion} • {snapshot.devDisclaimer}
        </div>
      </div>
    </div>
  );
}
