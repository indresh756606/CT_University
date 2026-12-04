import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { StatusBadge } from '../../components/StatusBadge';

interface QrVerifyResponse {
  valid: boolean;
  status: string;
  university: string;
  sessionName: string;
  sessionCode: string;
  category: string;
  studentName: string;
  maskedEnrollmentNumber: string;
  programmeName: string;
  issueVersion: string;
  issuedAt: string;
  revokedReason?: string | null;
}

export function VerifyQrPage() {
  const { token } = useParams<{ token: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['verify-qr', token],
    queryFn: () => apiFetch<QrVerifyResponse>(`/public/verify-qr/${token}`),
    enabled: Boolean(token),
    retry: false,
  });

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col items-center justify-center p-4">
      <div className="max-w-lg w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 pb-4 border-b border-light-outline-variant">
          <img
            src="/assets/ctu-crest-placeholder.png"
            alt="CTU Crest"
            className="w-10 h-10 object-contain rounded-sm border border-light-outline-variant p-0.5 bg-white"
          />
          <div>
            <h1 className="font-headline text-headline-sm text-light-primary">
              CT University Admit Card Verification
            </h1>
            <p className="text-body-sm text-light-on-surface-variant">
              Official QR Document Status Check
            </p>
          </div>
        </div>

        {isLoading && (
          <div className="py-10 text-center text-body-md text-light-on-surface-variant">
            Verifying security token...
          </div>
        )}

        {error && (
          <div className="mt-6 p-4 rounded-sm bg-light-error-container text-light-on-error-container">
            <div className="font-title text-title-md">Invalid Verification Token</div>
            <p className="text-body-md mt-1">
              {error instanceof Error ? error.message : 'Unable to verify this admit card.'}
            </p>
          </div>
        )}

        {data && (
          <div className="mt-6 flex flex-col gap-4">
            <div
              className={`p-4 rounded-sm flex items-center justify-between ${
                data.valid
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              <div className="flex items-center gap-2 font-title text-title-md">
                <span className="material-symbols-outlined">
                  {data.valid ? 'verified' : 'gpp_bad'}
                </span>
                <span>{data.valid ? 'Admit Card Valid' : 'Admit Card Not Valid'}</span>
              </div>
              <StatusBadge status={data.status} />
            </div>

            {data.revokedReason && (
              <div className="p-3 rounded-sm bg-warning-container text-on-warning-container text-body-md">
                {data.revokedReason}
              </div>
            )}

            <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-sm text-body-md">
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-light-on-surface-variant">Institution</dt>
                <dd className="font-semibold text-right">{data.university}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-light-on-surface-variant">Candidate Name</dt>
                <dd className="font-semibold text-right">{data.studentName}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-light-on-surface-variant">Enrollment (Masked)</dt>
                <dd className="font-mono text-right">{data.maskedEnrollmentNumber}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-light-on-surface-variant">Programme</dt>
                <dd className="text-right">{data.programmeName}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-light-on-surface-variant">Examination Session</dt>
                <dd className="text-right">{data.sessionName}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-light-on-surface-variant">Issue Version</dt>
                <dd className="font-mono text-xs text-right">{data.issueVersion}</dd>
              </div>
            </dl>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-light-outline-variant text-center">
          <Link to="/" className="text-label-lg font-label text-light-secondary hover:underline">
            Return to CTU Student Admit Card Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
