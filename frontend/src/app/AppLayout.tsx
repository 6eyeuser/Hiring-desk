import {
  BarChart3,
  BriefcaseBusiness,
  FileStack,
  FileText,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Sparkles,
  Users,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

import { Asterisk } from '../components/glyphs/Asterisk';
import { Avatar } from '../components/ui/Avatar';
import { useAuth } from '../features/auth/AuthContext';
import { AssistantPanel } from '../features/assistant/AssistantPanel';

const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, num: '01', end: true },
  { to: '/app/jobs', label: 'Jobs', icon: BriefcaseBusiness, num: '02' },
  { to: '/app/candidates', label: 'Candidates', icon: UsersRound, num: '03' },
  { to: '/app/pipeline', label: 'Pipeline', icon: BarChart3, num: '04' },
  { to: '/app/imports', label: 'Imports', icon: FileStack, num: '05', action: 'import.create' },
  { to: '/app/documents', label: 'Documents', icon: FileText, num: '06' },
  { to: '/app/assistant', label: 'Assistant', icon: Sparkles, num: '07' },
];

const ADMIN_NAV = [
  { to: '/app/audit', label: 'Audit log', icon: ScrollText, num: '08' },
  { to: '/app/users', label: 'Users', icon: Users, num: '09' },
];

const LAUNCHER_HIDDEN = ['/app', '/app/assistant'];

export default function AppLayout() {
  const { user, logout, can } = useAuth();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const location = useLocation();
  const showLauncher = !LAUNCHER_HIDDEN.includes(location.pathname);
  const nav = NAV.filter((item) => !item.action || can(item.action));

  return (
    <div className="layout">
      <aside className="sidebar">
        <NavLink to="/app" className="row" style={{ padding: '0 8px 24px', gap: 10 }}>
          <span className="brand-tile" aria-hidden>
            <Asterisk size={16} color="var(--cream)" />
          </span>
          <span className="strong" style={{ fontSize: 16, letterSpacing: '-0.03em' }}>
            hiringdesk.
          </span>
        </NavLink>

        <nav aria-label="Main navigation" className="stack" style={{ gap: 2 }}>
          {nav.map((item) => (
            <SidebarLink key={item.to} {...item} />
          ))}
          {can('audit.read') || can('user.manage') ? (
            <span className="eyebrow" style={{ padding: '18px 11px 6px', marginBottom: 4 }}>
              Admin
            </span>
          ) : null}
          {ADMIN_NAV.filter(
            (item) =>
              (item.to === '/app/audit' && can('audit.read')) ||
              (item.to === '/app/users' && can('user.manage')),
          ).map((item) => (
            <SidebarLink key={item.to} {...item} />
          ))}
        </nav>

        <div style={{ marginTop: 'auto' }}>
          <div className="row" style={{ padding: '0 6px', gap: 9 }}>
            <Avatar name={user?.full_name ?? 'Guest'} size={30} />
            <span style={{ minWidth: 0 }}>
              <span
                className="small strong"
                style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {user?.full_name}
              </span>
              <span className="mono-tiny" style={{ textTransform: 'capitalize' }}>
                {user?.role}
              </span>
            </span>
          </div>
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => void logout()}
            style={{ marginTop: 10 }}
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>

      <main className="layout__main">
        <Outlet />
      </main>

      <nav className="mobile-tabs" aria-label="Mobile navigation">
        {nav.slice(0, 5).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `mobile-tab ${isActive ? 'mobile-tab--active' : ''}`}
          >
            <item.icon size={17} aria-hidden />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {showLauncher ? (
        <button
          className="assistant-launcher"
          onClick={() => setAssistantOpen(true)}
          aria-label="Open the assistant"
          type="button"
        >
          <Sparkles size={16} aria-hidden />
          <span>Ask</span>
        </button>
      ) : null}

      <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} />
    </div>
  );
}

function SidebarLink({
  to,
  label,
  icon: Icon,
  num,
  end,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  num: string;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`}
    >
      <span className="sidebar-link__num" aria-hidden>
        {num}
      </span>
      <Icon size={16} aria-hidden />
      {label}
    </NavLink>
  );
}
