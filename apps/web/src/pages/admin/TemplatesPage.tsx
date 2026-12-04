import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { TemplateKey } from '@ctu/contracts';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { StatusBadge } from '../../components/StatusBadge';
import {
  AdmitCardHtmlPreview,
  type PreviewSnapshot,
} from '../../components/AdmitCardHtmlPreview';

interface TemplateItem {
  id: string;
  key: TemplateKey;
  name: string;
  description: string;
  version: number;
  isDefault: boolean;
  isApproved: boolean;
}

interface InstructionItem {
  id: string;
  title: string | null;
  body: string;
  displayOrder: number;
  scopeType: string;
  isActive: boolean;
  version: number;
}

interface SignatoryItem {
  id: string;
  name: string;
  designation: string;
  isActive: boolean;
  isApproved: boolean;
  version: number;
}

export function TemplatesPage() {
  const qc = useQueryClient();
  const [previewKey, setPreviewKey] = useState<TemplateKey>('CTU_CLASSIC_UNIVERSITY');

  const { data: tplData } = useQuery({
    queryKey: ['templates'],
    queryFn: () => apiFetch<{ templates: TemplateItem[] }>('/templates'),
  });
  const { data: instData } = useQuery({
    queryKey: ['instructions'],
    queryFn: () => apiFetch<{ instructions: InstructionItem[] }>('/instructions'),
  });
  const { data: sigData } = useQuery({
    queryKey: ['signatories'],
    queryFn: () => apiFetch<{ signatories: SignatoryItem[] }>('/signatories'),
  });

  const [instTitle, setInstTitle] = useState('');
  const [instBody, setInstBody] = useState('');
  const [sigName, setSigName] = useState('');
  const [sigDesig, setSigDesig] = useState('Controller of Examinations, CT University');

  const setDefaultTemplate = async (id: string) => {
    await apiFetch(`/templates/${id}/default`, { method: 'POST' });
    await qc.invalidateQueries({ queryKey: ['templates'] });
  };

  const addInstruction = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/instructions', {
      method: 'POST',
      body: JSON.stringify({
        title: instTitle,
        body: instBody,
        displayOrder: (instData?.instructions.length ?? 0) + 1,
      }),
    });
    setInstTitle('');
    setInstBody('');
    await qc.invalidateQueries({ queryKey: ['instructions'] });
  };

  const toggleInstruction = async (inst: InstructionItem) => {
    await apiFetch(`/instructions/${inst.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !inst.isActive }),
    });
    await qc.invalidateQueries({ queryKey: ['instructions'] });
  };

  const addSignatory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/signatories', {
      method: 'POST',
      body: JSON.stringify({ name: sigName, designation: sigDesig }),
    });
    setSigName('');
    await qc.invalidateQueries({ queryKey: ['signatories'] });
  };

  const activeSignatory = sigData?.signatories.find((s) => s.isActive);
  const activeInstructions = (instData?.instructions ?? []).filter((i) => i.isActive);

  const sampleSnapshot: PreviewSnapshot = {
    universityName: 'CT UNIVERSITY',
    universityAddress:
      'NH-5, Ferozepur Road, Ludhiana, Punjab – 142024, India • www.ctuniversity.in',
    devDisclaimer: 'Template Preview — Synthetic Demo Record',
    sessionCode: 'CTU-ET-2026-12',
    sessionName: 'End Term — Dec 2026',
    academicYear: '2026-27',
    categoryName: 'End Term Examination',
    student: {
      enrollmentNumber: 'CTU202600123',
      rollNumber: '26104001',
      fullName: 'Aarav Sharma (Sample Preview)',
      fatherName: 'Rajesh Sharma',
      schoolName: 'Computer Science and Engineering & Computer Applications',
      programmeName: 'B.Tech Computer Science & Engineering',
      programmeCode: 'BTECH-CSE',
      semesterLabel: 'Sem 5',
    },
    papers: [
      {
        paperCode: 'CS-501',
        paperTitle: 'Compiler Design',
        examDate: '2026-12-15',
        startTime: '10:00',
        endTime: '13:00',
        paperType: 'THEORY',
        venueRoom: 'Block-A, Hall 201',
      },
      {
        paperCode: 'CS-502',
        paperTitle: 'Computer Networks & Security',
        examDate: '2026-12-18',
        startTime: '10:00',
        endTime: '13:00',
        paperType: 'THEORY',
        venueRoom: 'Block-A, Hall 204',
      },
    ],
    instructions: activeInstructions.map((i) => ({ title: i.title, body: i.body })),
    signatory: {
      name: activeSignatory?.name ?? 'Controller of Examinations',
      designation: activeSignatory?.designation ?? 'CT University, Ludhiana',
    },
    versions: {
      templateKey: previewKey,
      templateName:
        tplData?.templates.find((t) => t.key === previewKey)?.name ?? previewKey,
      templateVersion:
        tplData?.templates.find((t) => t.key === previewKey)?.version ?? 1,
      sessionVersion: 1,
      timetableVersion: 1,
      generatedAt: new Date().toISOString(),
    },
    qrVerifyUrl: 'https://portal.ctu-demo.local/verify/sample-preview-token',
  };

  return (
    <AdminShell
      title="Templates, Instructions & Official Signatory"
      subtitle="Configure the 5 CTU admit card design variants, approved examination instructions, and Controller of Examinations signatory profile"
    >
      {/* 5 Template Gallery */}
      <section className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {(tplData?.templates ?? []).map((t) => (
          <div
            key={t.id}
            className={`bg-light-surface-container-lowest border rounded-md p-4 flex flex-col justify-between gap-3 ${
              previewKey === t.key
                ? 'border-light-primary ring-1 ring-light-primary'
                : 'border-light-outline-variant'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-light-on-surface-variant">v{t.version}</span>
                {t.isDefault && <StatusBadge status="APPROVED" label="Default" />}
              </div>
              <h3 className="font-title text-title-md mt-1">{t.name}</h3>
              <p className="text-body-sm text-light-on-surface-variant mt-1">{t.description}</p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setPreviewKey(t.key)}
                className="flex-1 px-2.5 py-1.5 rounded-sm border border-light-outline-variant text-label-sm font-label hover:bg-light-surface-container-low"
              >
                Preview
              </button>
              {!t.isDefault && (
                <button
                  type="button"
                  onClick={() => setDefaultTemplate(t.id)}
                  className="px-2.5 py-1.5 rounded-sm bg-light-primary text-light-on-primary text-label-sm font-label"
                >
                  Set Default
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Live Sample Preview */}
      <section className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-headline text-headline-sm">
            Live Template Preview ({sampleSnapshot.versions.templateName})
          </h2>
          <span className="text-body-sm text-light-on-surface-variant">
            Production templates require CTU Examination Department approval
          </span>
        </div>
        <AdmitCardHtmlPreview snapshot={sampleSnapshot} overrideTemplateKey={previewKey} />
      </section>

      {/* Instructions & Signatory Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">Examination Instructions</h2>
          <ul className="divide-y divide-light-outline-variant">
            {(instData?.instructions ?? []).map((inst) => (
              <li key={inst.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <div className="font-title text-title-md">
                    {inst.displayOrder}. {inst.title || 'General Instruction'}{' '}
                    <span className="font-mono text-xs text-light-on-surface-variant">
                      (v{inst.version})
                    </span>
                  </div>
                  <p className="text-body-sm text-light-on-surface-variant mt-0.5">{inst.body}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleInstruction(inst)}
                  className={`px-2.5 py-1 rounded-full text-label-sm font-label ${
                    inst.isActive
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-surface-container-high text-light-on-surface-variant'
                  }`}
                >
                  {inst.isActive ? 'Active' : 'Disabled'}
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={addInstruction} className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
            <input
              value={instTitle}
              onChange={(e) => setInstTitle(e.target.value)}
              placeholder="Instruction Title (optional)"
              className="rounded-sm border border-light-outline px-3 py-1.5 text-sm"
            />
            <textarea
              required
              rows={2}
              value={instBody}
              onChange={(e) => setInstBody(e.target.value)}
              placeholder="Official examination instruction text..."
              className="rounded-sm border border-light-outline px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="self-start px-4 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm"
            >
              Add Instruction
            </button>
          </form>
        </section>

        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">Controller of Examinations Signatory</h2>
          <div className="space-y-2">
            {(sigData?.signatories ?? []).map((sig) => (
              <div
                key={sig.id}
                className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between"
              >
                <div>
                  <div className="font-title text-title-md">{sig.name}</div>
                  <div className="text-body-sm text-light-on-surface-variant">{sig.designation}</div>
                </div>
                <StatusBadge status={sig.isApproved ? 'APPROVED' : 'DRAFT'} />
              </div>
            ))}
          </div>

          <form onSubmit={addSignatory} className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
            <label className="font-label text-label-sm">Register Official Signatory</label>
            <input
              required
              value={sigName}
              onChange={(e) => setSigName(e.target.value)}
              placeholder="Signatory Name"
              className="rounded-sm border border-light-outline px-3 py-1.5 text-sm"
            />
            <input
              required
              value={sigDesig}
              onChange={(e) => setSigDesig(e.target.value)}
              placeholder="Official Designation"
              className="rounded-sm border border-light-outline px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="self-start px-4 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm"
            >
              Save Signatory Profile
            </button>
          </form>
        </section>
      </div>
    </AdminShell>
  );
}
