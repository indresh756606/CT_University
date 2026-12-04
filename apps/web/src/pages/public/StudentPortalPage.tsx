import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import {
  AdmitCardHtmlPreview,
  type PreviewSnapshot,
} from '../../components/AdmitCardHtmlPreview';

interface PublicSession {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  semesterLabel: string | null;
  startDate: string;
  endDate: string;
  allowStudentPhotoUpload: boolean;
  photoRequired: boolean;
  category: { name: string };
}

interface VerifiedPayload {
  accessToken: string;
  needsPhoto: boolean;
  allowPhotoUpload: boolean;
  cardAvailable: boolean;
  student: {
    enrollmentNumber: string;
    rollNumber?: string | null;
    fullName: string;
    fatherName?: string | null;
    schoolName: string;
    programmeName: string;
    semesterLabel: string;
    hasPhoto: boolean;
    photoStatus: string;
  };
  session: {
    id: string;
    code: string;
    name: string;
    categoryName: string;
    academicYear: string;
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
  snapshot: PreviewSnapshot | null;
}

export function StudentPortalPage() {
  const { data: initData, isLoading } = useQuery({
    queryKey: ['public-sessions'],
    queryFn: () =>
      apiFetch<{
        sessions: PublicSession[];
        branding: Record<string, string> | null;
        verificationMode: string;
      }>('/public/sessions'),
  });

  const [sessionId, setSessionId] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [step, setStep] = useState<'lookup' | 'verify' | 'result'>('lookup');
  const [challengePrompt, setChallengePrompt] = useState('');
  const [verificationValue, setVerificationValue] = useState('');
  const [verifiedData, setVerifiedData] = useState<VerifiedPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);

  const sessions = initData?.sessions ?? [];
  const activeSessionId = sessionId || sessions[0]?.id || '';
  const branding = initData?.branding;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!activeSessionId || !identifier.trim()) {
      setError('Please select an examination session and enter your Enrollment or Roll Number.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ prompt: string }>('/public/admit-card/lookup', {
        method: 'POST',
        body: JSON.stringify({ sessionId: activeSessionId, identifier: identifier.trim() }),
      });
      setChallengePrompt(res.prompt);
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate examination session.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<VerifiedPayload>('/public/admit-card/verify', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSessionId,
          identifier: identifier.trim(),
          verificationValue: verificationValue.trim(),
        }),
      });
      setVerifiedData(res);
      setStep('result');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !verifiedData) return;
    setBusy(true);
    setError(null);
    setPhotoMsg(null);
    try {
      const form = new FormData();
      form.append('photo', file);
      await apiFetch(`/public/admit-card/${verifiedData.accessToken}/photo`, {
        method: 'POST',
        body: form,
      });
      // Re-verify to fetch freshly generated snapshot
      const refreshed = await apiFetch<VerifiedPayload>('/public/admit-card/verify', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSessionId,
          identifier: identifier.trim(),
          verificationValue: verificationValue.trim(),
        }),
      });
      setVerifiedData(refreshed);
      setPhotoMsg('Passport photograph validated and admit card updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const resetFlow = () => {
    setStep('lookup');
    setVerificationValue('');
    setVerifiedData(null);
    setError(null);
    setPhotoMsg(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Dev Environment Banner */}
      <div className="no-print bg-light-inverse-surface text-light-inverse-on-surface text-body-sm px-4 py-1.5 text-center">
        {branding?.devBannerText ??
          'Development Environment — Synthetic Demo Fixtures Active. Production issuance requires CTU approval.'}
      </div>

      {/* Institutional Header */}
      <header className="no-print bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/ctu-crest-placeholder.png"
              alt="CT University Crest"
              className="w-11 h-11 object-contain rounded-sm border border-light-outline-variant p-0.5 bg-white"
            />
            <div>
              <h1 className="font-headline text-headline-sm sm:text-headline-md text-light-primary leading-tight">
                CT University, Ludhiana
              </h1>
              <p className="text-body-sm text-light-on-surface-variant">
                Examination Department • Official Admit Card Download Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href={
                branding?.grievancePortalUrl ??
                'https://www.ctuniversity.in/academics/academic-info/examination-grievances-portal'
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-light-outline-variant text-label-sm font-label text-light-on-surface hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-[16px]">support_agent</span>
              Exam Helpdesk / Grievance
            </a>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-label-sm font-label text-light-primary hover:bg-light-surface-variant"
            >
              <span className="material-symbols-outlined text-[16px]">admin_panel_settings</span>
              Admin Console
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {step !== 'result' && (
          <div className="max-w-xl mx-auto flex flex-col gap-6">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 sm:p-8 shadow-sm">
              <div className="flex items-center gap-2 text-light-primary mb-2">
                <span className="material-symbols-outlined text-[22px]">badge</span>
                <span className="font-label text-label-sm uppercase tracking-wider">
                  Student Self-Service
                </span>
              </div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Download Examination Admit Card
              </h2>
              <p className="text-body-md text-light-on-surface-variant mt-1">
                Select your published examination session, enter your University Enrollment or Roll Number, and complete identity verification.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 p-3.5 rounded-sm bg-light-error-container text-light-on-error-container text-body-md flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-[18px] mt-0.5">error</span>
                  <span>{error}</span>
                </div>
              )}

              {isLoading ? (
                <div className="py-8 text-center text-body-md text-light-on-surface-variant">
                  Loading published examination sessions...
                </div>
              ) : sessions.length === 0 ? (
                <div className="mt-6 p-4 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md">
                  No examination sessions are currently published for student download.
                </div>
              ) : step === 'lookup' ? (
                <form onSubmit={handleLookup} className="mt-6 flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="sessionSelect" className="font-label text-label-lg">
                      Published Examination Session
                    </label>
                    <select
                      id="sessionSelect"
                      value={activeSessionId}
                      onChange={(e) => setSessionId(e.target.value)}
                      className="w-full rounded-sm border border-light-outline bg-white px-3 py-2.5 text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                    >
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code}) — {s.category.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="identifierInput" className="font-label text-label-lg">
                      Enrollment Number / University Roll Number
                    </label>
                    <input
                      id="identifierInput"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. CTU202600123 or 00260412"
                      className="w-full rounded-sm border border-light-outline bg-white px-3 py-2.5 font-mono text-mono-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-2 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                  >
                    <span>{busy ? 'Checking...' : 'Continue to Verification'}</span>
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerify} className="mt-6 flex flex-col gap-4">
                  <div className="p-3 rounded-sm bg-info-container text-on-info-container text-body-md">
                    {challengePrompt}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="verifyInput" className="font-label text-label-lg">
                      Date of Birth (YYYY-MM-DD)
                    </label>
                    <input
                      id="verifyInput"
                      type="text"
                      required
                      value={verificationValue}
                      onChange={(e) => setVerificationValue(e.target.value)}
                      placeholder="YYYY-MM-DD (e.g. 2005-04-12)"
                      className="w-full rounded-sm border border-light-outline bg-white px-3 py-2.5 font-mono text-mono-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('lookup')}
                      className="px-4 py-2.5 rounded-sm border border-light-outline-variant bg-white font-label text-label-lg hover:bg-light-surface-container-low"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                    >
                      {busy ? 'Verifying...' : 'Verify & View Admit Card'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Synthetic Demo Helper Box */}
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-4 text-body-sm text-light-on-surface-variant">
              <div className="font-label text-label-sm text-light-on-surface mb-1">
                Development Demo Student Fixtures (Synthetic Data)
              </div>
              <ul className="space-y-1 font-mono text-xs">
                <li>• End Term: <strong className="text-light-on-surface">CTU202600123</strong> / DOB: <strong className="text-light-on-surface">2005-04-12</strong> (Published)</li>
                <li>• Leading-zero ID: <strong className="text-light-on-surface">00260412</strong> / DOB: <strong className="text-light-on-surface">2004-09-21</strong> (Published)</li>
                <li>• Re-appear: <strong className="text-light-on-surface">CTU202500877</strong> / DOB: <strong className="text-light-on-surface">2004-11-03</strong> (Published)</li>
                <li>• Clearance Hold: <strong className="text-light-on-surface">CTU202600125</strong> / DOB: <strong className="text-light-on-surface">2005-01-19</strong> (Blocked)</li>
              </ul>
            </div>
          </div>
        )}

        {step === 'result' && verifiedData && (
          <div className="flex flex-col gap-6">
            {/* Action Bar */}
            <div className="no-print bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={resetFlow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-light-outline-variant text-label-sm font-label hover:bg-light-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  Lookup Another
                </button>
                <div>
                  <div className="font-title text-title-md">{verifiedData.student.fullName}</div>
                  <div className="text-body-sm text-light-on-surface-variant font-mono">
                    {verifiedData.student.enrollmentNumber} • {verifiedData.session.name}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {verifiedData.allowPhotoUpload && (
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-light-outline-variant bg-white font-label text-label-lg hover:bg-light-surface-container-low">
                    <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
                    <span>{verifiedData.student.hasPhoto ? 'Replace Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}

                {verifiedData.cardAvailable && (
                  <>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-light-outline-variant bg-white font-label text-label-lg hover:bg-light-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-[18px]">print</span>
                      Print A4
                    </button>
                    <a
                      href={`/api/v1/public/admit-card/${verifiedData.accessToken}/download`}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
                    >
                      <span className="material-symbols-outlined text-[18px]">download</span>
                      Download Official PDF
                    </a>
                  </>
                )}
              </div>
            </div>

            {photoMsg && (
              <div className="no-print p-3.5 rounded-sm bg-success-container text-on-success-container text-body-md">
                {photoMsg}
              </div>
            )}

            {error && (
              <div className="no-print p-3.5 rounded-sm bg-light-error-container text-light-on-error-container text-body-md">
                {error}
              </div>
            )}

            {verifiedData.needsPhoto && (
              <div className="no-print p-5 rounded-md bg-warning-container text-on-warning-container border border-warning/30">
                <h3 className="font-headline text-headline-sm">Passport Photograph Required</h3>
                <p className="text-body-md mt-1">
                  An approved passport-size photograph is required before your admit card PDF can be generated. Please upload a clear JPEG or PNG portrait photograph above.
                </p>
              </div>
            )}

            {verifiedData.snapshot && (
              <AdmitCardHtmlPreview
                snapshot={verifiedData.snapshot}
                photoUrl={
                  verifiedData.student.hasPhoto
                    ? `/api/v1/public/admit-card/${verifiedData.accessToken}/photo?v=${verifiedData.student.photoStatus}`
                    : null
                }
              />
            )}
          </div>
        )}
      </main>

      {/* Official CTU Footer */}
      <footer className="no-print border-t border-light-outline-variant bg-light-surface-container-lowest py-5 px-4 text-center text-body-sm text-light-on-surface-variant">
        <div>
          CT University • NH-5, Ferozepur Road, Ludhiana, Punjab – 142024, India •{' '}
          <a href="https://www.ctuniversity.in/" target="_blank" rel="noreferrer" className="text-light-secondary hover:underline">
            www.ctuniversity.in
          </a>
        </div>
        <div className="mt-1">
          Helpline: +91-9914511016 • Toll-Free: 1800-137-7777 • Email: info@ctuniversity.in
        </div>
      </footer>
    </div>
  );
}
