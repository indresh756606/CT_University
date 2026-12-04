import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './lib/auth-context';
import { StudentPortalPage } from './pages/public/StudentPortalPage';
import { VerifyQrPage } from './pages/public/VerifyQrPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { SessionsPage } from './pages/admin/SessionsPage';
import { ImportWizardPage } from './pages/admin/ImportWizardPage';
import { StudentsPage } from './pages/admin/StudentsPage';
import { TimetablePage } from './pages/admin/TimetablePage';
import { PhotosPage } from './pages/admin/PhotosPage';
import { TemplatesPage } from './pages/admin/TemplatesPage';
import { BulkGenerationPage } from './pages/admin/BulkGenerationPage';
import { RepositoryPage } from './pages/admin/RepositoryPage';
import { IntegrationsPage } from './pages/admin/IntegrationsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { SettingsPage } from './pages/admin/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
    },
  },
});

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Student & QR Verification Routes */}
            <Route path="/" element={<StudentPortalPage />} />
            <Route path="/verify/:token" element={<VerifyQrPage />} />

            {/* Admin Auth */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Protected Admin Console */}
            <Route path="/admin" element={<RequireAdmin><DashboardPage /></RequireAdmin>} />
            <Route path="/admin/sessions" element={<RequireAdmin><SessionsPage /></RequireAdmin>} />
            <Route path="/admin/import" element={<RequireAdmin><ImportWizardPage /></RequireAdmin>} />
            <Route path="/admin/students" element={<RequireAdmin><StudentsPage /></RequireAdmin>} />
            <Route path="/admin/timetable" element={<RequireAdmin><TimetablePage /></RequireAdmin>} />
            <Route path="/admin/photos" element={<RequireAdmin><PhotosPage /></RequireAdmin>} />
            <Route path="/admin/templates" element={<RequireAdmin><TemplatesPage /></RequireAdmin>} />
            <Route path="/admin/bulk" element={<RequireAdmin><BulkGenerationPage /></RequireAdmin>} />
            <Route path="/admin/repository" element={<RequireAdmin><RepositoryPage /></RequireAdmin>} />
            <Route path="/admin/integrations" element={<RequireAdmin><IntegrationsPage /></RequireAdmin>} />
            <Route path="/admin/audit" element={<RequireAdmin><AuditLogsPage /></RequireAdmin>} />
            <Route path="/admin/settings" element={<RequireAdmin><SettingsPage /></RequireAdmin>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
