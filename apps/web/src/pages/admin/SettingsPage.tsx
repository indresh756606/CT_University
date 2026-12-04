import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { AdminShell } from '../../components/AdminShell';
import { useAuth } from '../../lib/auth-context';

export function SettingsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: schoolsData } = useQuery({
    queryKey: ['schools'],
    queryFn: () =>
      apiFetch<{
        schools: Array<{
          id: string;
          code: string;
          name: string;
          programmes: Array<{ id: string; code: string; name: string }>;
          _count: { students: number };
        }>;
      }>('/academic/schools'),
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () =>
      apiFetch<{
        users: Array<{
          id: string;
          email: string;
          fullName: string;
          designation: string;
          roleCode: string;
          school?: { name: string } | null;
        }>;
      }>('/users'),
    enabled: user?.roleCode === 'SUPER_ADMIN',
  });

  const [schoolCode, setSchoolCode] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [progSchoolId, setProgSchoolId] = useState('');
  const [progCode, setProgCode] = useState('');
  const [progName, setProgName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const addSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/academic/schools', {
      method: 'POST',
      body: JSON.stringify({ code: schoolCode, name: schoolName }),
    });
    setSchoolCode('');
    setSchoolName('');
    setMsg('Academic school added.');
    await qc.invalidateQueries({ queryKey: ['schools'] });
  };

  const addProgramme = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSchool = progSchoolId || schoolsData?.schools[0]?.id;
    if (!targetSchool) return;
    await apiFetch('/academic/programmes', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: targetSchool,
        code: progCode,
        name: progName,
      }),
    });
    setProgCode('');
    setProgName('');
    setMsg('Programme added to academic hierarchy.');
    await qc.invalidateQueries({ queryKey: ['schools'] });
  };

  return (
    <AdminShell
      title="Academic Hierarchy, Roles & System Configuration"
      subtitle="Configurable CTU Schools, Programmes, and Role-Based Access Control (RBAC)"
    >
      {msg && (
        <div className="p-3 rounded-sm bg-success-container text-on-success-container text-body-md">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">
            CTU Academic Schools &amp; Programmes ({schoolsData?.schools.length ?? 0})
          </h2>
          <div className="divide-y divide-light-outline-variant max-h-96 overflow-y-auto">
            {(schoolsData?.schools ?? []).map((s) => (
              <div key={s.id} className="py-3">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md">
                    {s.name} <span className="font-mono text-xs text-light-on-surface-variant">({s.code})</span>
                  </span>
                  <span className="font-mono text-xs text-light-on-surface-variant">
                    {s._count.students} students
                  </span>
                </div>
                {s.programmes.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {s.programmes.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-xs font-mono"
                      >
                        {p.code}: {p.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {user?.roleCode !== 'SCHOOL_COORDINATOR' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-light-outline-variant">
              <form onSubmit={addSchool} className="flex flex-col gap-2">
                <div className="font-label text-label-sm">Add Academic School</div>
                <input
                  required
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                  placeholder="Code (e.g. SOA)"
                  className="rounded-sm border border-light-outline px-2.5 py-1.5 font-mono text-xs"
                />
                <input
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="School Name"
                  className="rounded-sm border border-light-outline px-2.5 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  className="self-start px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary text-label-sm font-label"
                >
                  Add School
                </button>
              </form>

              <form onSubmit={addProgramme} className="flex flex-col gap-2">
                <div className="font-label text-label-sm">Add Programme</div>
                <select
                  value={progSchoolId || schoolsData?.schools[0]?.id || ''}
                  onChange={(e) => setProgSchoolId(e.target.value)}
                  className="rounded-sm border border-light-outline px-2.5 py-1.5 text-xs bg-white"
                >
                  {(schoolsData?.schools ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={progCode}
                  onChange={(e) => setProgCode(e.target.value)}
                  placeholder="Code (e.g. BTECH-AI)"
                  className="rounded-sm border border-light-outline px-2.5 py-1.5 font-mono text-xs"
                />
                <input
                  required
                  value={progName}
                  onChange={(e) => setProgName(e.target.value)}
                  placeholder="Programme Name"
                  className="rounded-sm border border-light-outline px-2.5 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  className="self-start px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary text-label-sm font-label"
                >
                  Add Programme
                </button>
              </form>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">RBAC &amp; Official Accounts</h2>
          {user?.roleCode !== 'SUPER_ADMIN' ? (
            <p className="text-body-md text-light-on-surface-variant">
              User and role management is restricted to <code className="font-mono">SUPER_ADMIN</code> (CTU IT Administrator). Sign in as <code className="font-mono">it.admin@ctu-demo.local</code> to manage staff accounts.
            </p>
          ) : (
            <ul className="divide-y divide-light-outline-variant">
              {(usersData?.users ?? []).map((u) => (
                <li key={u.id} className="py-3">
                  <div className="font-title text-title-md">{u.fullName}</div>
                  <div className="font-mono text-xs text-light-on-surface-variant">
                    {u.email} • {u.roleCode}
                  </div>
                  <div className="text-body-sm text-light-on-surface-variant">
                    {u.designation} {u.school ? `• Scope: ${u.school.name}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
