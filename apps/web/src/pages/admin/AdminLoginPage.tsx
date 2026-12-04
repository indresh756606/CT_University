import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

export function AdminLoginPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('coe@ctu-demo.local');
  const [password, setPassword] = useState('CtuDemo@2026!');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await refresh();
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-8 shadow-sm">
        <div className="flex items-center gap-3 pb-5 border-b border-light-outline-variant">
          <img
            src="/assets/ctu-crest-placeholder.png"
            alt="CTU Crest"
            className="w-10 h-10 object-contain rounded-sm border border-light-outline-variant p-0.5 bg-white"
          />
          <div>
            <h1 className="font-headline text-headline-sm text-light-on-surface">
              CTU Exam Portal — Admin Console
            </h1>
            <p className="text-body-sm text-light-on-surface-variant">
              Authorized Examination Department &amp; IT Sign-In
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-sm bg-light-error-container text-light-on-error-container text-body-md">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="font-label text-label-lg">
              Official Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-sm border border-light-outline px-3 py-2 text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="font-label text-label-lg">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-sm border border-light-outline px-3 py-2 text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-2 w-full py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
          >
            {busy ? 'Signing In...' : 'Sign In to Admin Console'}
          </button>
        </form>

        <div className="mt-6 p-3.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface-variant">
          <div className="font-label text-label-sm text-light-on-surface mb-1">
            Development Demo Accounts (Password: <code className="font-mono">CtuDemo@2026!</code>)
          </div>
          <div className="space-y-1 font-mono text-xs">
            <button
              type="button"
              onClick={() => setEmail('coe@ctu-demo.local')}
              className="block hover:underline text-left text-light-secondary"
            >
              • coe@ctu-demo.local (Controller of Exams)
            </button>
            <button
              type="button"
              onClick={() => setEmail('it.admin@ctu-demo.local')}
              className="block hover:underline text-left text-light-secondary"
            >
              • it.admin@ctu-demo.local (Super Admin / CTU IT)
            </button>
            <button
              type="button"
              onClick={() => setEmail('coord.cse@ctu-demo.local')}
              className="block hover:underline text-left text-light-secondary"
            >
              • coord.cse@ctu-demo.local (CSE School Coordinator)
            </button>
          </div>
        </div>

        <div className="mt-5 text-center">
          <Link to="/" className="text-label-sm font-label text-light-secondary hover:underline">
            ← Back to Student Admit Card Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
