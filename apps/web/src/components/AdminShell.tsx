import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { hasPermission, PERMISSIONS, type Permission } from '@ctu/contracts';
import { useAuth } from '../lib/auth-context';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  permission?: Permission;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true, permission: PERMISSIONS.DASHBOARD_VIEW },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/admin/sessions', label: 'Examination Sessions', icon: 'event_note', permission: PERMISSIONS.SESSION_READ },
      { to: '/admin/import', label: 'XLSX / CSV Import', icon: 'upload_file', permission: PERMISSIONS.IMPORT_UPLOAD },
      { to: '/admin/students', label: 'Student Records', icon: 'school', permission: PERMISSIONS.STUDENT_READ },
      { to: '/admin/timetable', label: 'Timetable & Papers', icon: 'calendar_month', permission: PERMISSIONS.TIMETABLE_READ },
      { to: '/admin/photos', label: 'Student Photos', icon: 'portrait', permission: PERMISSIONS.PHOTO_READ },
    ],
  },
  {
    title: 'Governance',
    items: [
      { to: '/admin/templates', label: 'Templates & Seals', icon: 'description', permission: PERMISSIONS.TEMPLATE_READ },
      { to: '/admin/bulk', label: 'Bulk Generation', icon: 'dynamic_feed', permission: PERMISSIONS.GENERATION_READ },
      { to: '/admin/repository', label: 'Admit Card Repository', icon: 'folder_shared', permission: PERMISSIONS.ADMIT_CARD_READ },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/admin/integrations', label: 'SmartExam Sync', icon: 'hub', permission: PERMISSIONS.DASHBOARD_VIEW },
      { to: '/admin/audit', label: 'Audit Logs', icon: 'history', permission: PERMISSIONS.AUDIT_READ },
      { to: '/admin/settings', label: 'Academic & Users', icon: 'admin_panel_settings', permission: PERMISSIONS.ACADEMIC_READ },
    ],
  },
];

interface AdminShellProps {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AdminShell({ title, subtitle, actions, children }: AdminShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.fullName ?? 'CTU')
    .replace(/^(Dr\.|Prof\.|Er\.)\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-4">
      <div className="flex flex-col gap-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-2 pt-1 pb-4 border-b border-light-outline-variant">
          <div className="flex items-center gap-3">
            <img
              src="/assets/ctu-crest-placeholder.png"
              alt="CTU Crest"
              className="w-9 h-9 object-contain rounded-sm border border-light-outline-variant p-0.5 bg-white"
            />
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface leading-tight">
                CTU Exam Portal
              </span>
              <span className="text-body-sm text-light-on-surface-variant">
                Admin Console
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-light-on-surface-variant"
            aria-label="Close navigation"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Grouped 4-Section Left Rail */}
        <nav aria-label="Admin navigation" className="flex flex-col gap-5">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.permission || (user && hasPermission(user.roleCode, item.permission))
            );
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title} className="flex flex-col gap-1">
                <span className="px-2.5 font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  {group.title}
                </span>
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      isActive
                        ? 'flex items-center gap-2.5 px-2.5 py-2 rounded-sm bg-light-primary text-light-on-primary transition-colors duration-state-change'
                        : 'flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change'
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            isActive ? 'text-light-on-primary' : 'text-light-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span className={isActive ? 'font-label text-label-lg' : 'text-body-md'}>
                          {item.label}
                        </span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Signed-In Official */}
      <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-3">
        {user?.schoolName && (
          <div className="px-2.5 py-1.5 rounded-sm bg-warning-container text-on-warning-container text-body-sm">
            Scope: {user.schoolName}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-full bg-light-surface-variant text-light-on-surface-variant flex items-center justify-center font-label text-label-sm">
              {initials}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-light-on-surface truncate">
                {user?.fullName}
              </span>
              <span className="text-body-sm text-light-on-surface-variant truncate">
                {user?.designation}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
        <NavLink
          to="/"
          className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant text-center font-label text-label-sm text-light-secondary hover:bg-light-surface-container-low"
        >
          Open Public Student Portal →
        </NavLink>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface">
      {/* Desktop Left Rail */}
      <aside className="hidden lg:block w-[260px] shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[270px] bg-light-surface-container-lowest border-r border-light-outline-variant z-10 overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-sm border border-light-outline-variant text-light-on-surface"
              aria-label="Open navigation"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <div className="flex flex-col">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                {title}
              </h1>
              <span className="text-body-sm text-light-on-surface-variant">
                {subtitle}
              </span>
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 flex flex-col gap-6">{children}</main>
      </div>
    </div>
  );
}
