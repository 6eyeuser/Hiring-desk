import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import ForbiddenPage from '../features/errors/ForbiddenPage';
import NotFoundPage from '../features/errors/NotFoundPage';
import { useAuth } from '../features/auth/AuthContext';
import AppLayout from './AppLayout';

// Route-level code splitting keeps the landing page and first paint light:
// each screen below loads on demand.
const LandingPage = lazy(() => import('../features/landing/LandingPage'));
const LoginPage = lazy(() => import('../features/auth/LoginPage'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const JobsPage = lazy(() => import('../features/jobs/JobsPage'));
const JobDetailPage = lazy(() => import('../features/jobs/JobDetailPage'));
const CandidatesPage = lazy(() => import('../features/candidates/CandidatesPage'));
const PipelinePage = lazy(() => import('../features/pipeline/PipelinePage'));
const ImportsPage = lazy(() => import('../features/imports/ImportsPage'));
const ImportWizardPage = lazy(() => import('../features/imports/ImportWizardPage'));
const DocumentsPage = lazy(() => import('../features/documents/DocumentsPage'));
const AssistantPage = lazy(() => import('../features/assistant/AssistantPage'));
const UsersPage = lazy(() => import('../features/users/UsersPage'));
const AuditPageLazy = lazy(() => import('../features/audit/AuditPage'));

function PageFallback() {
  return (
    <div className="page-fallback" role="status" aria-label="Loading page">
      <span className="skeleton" style={{ width: 150, height: 18 }} />
      <span className="skeleton" style={{ width: 240, height: 34 }} />
    </div>
  );
}

function lazyPage(node: React.ReactNode) {
  return <Suspense fallback={<PageFallback />}>{node}</Suspense>;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="login-shell">
        <span className="skeleton" style={{ width: 120, height: 20 }} />
      </div>
    );
  }
  if (!user) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  return <>{children}</>;
}

function RequireAction({ action, children }: { action: string; children: React.ReactNode }) {
  const { can } = useAuth();
  if (!can(action)) return <ForbiddenPage />;
  return <>{children}</>;
}

export default function AppRouter() {
  const { user, loading } = useAuth();

  return (
    <Routes>
      <Route path="/" element={lazyPage(<LandingPage />)} />
      <Route
        path="/login"
        element={user && !loading ? <Navigate to="/app" replace /> : lazyPage(<LoginPage />)}
      />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={lazyPage(<DashboardPage />)} />
        <Route path="jobs" element={lazyPage(<JobsPage />)} />
        <Route path="jobs/:id" element={lazyPage(<JobDetailPage />)} />
        <Route path="candidates" element={lazyPage(<CandidatesPage />)} />
        <Route path="pipeline" element={lazyPage(<PipelinePage />)} />
        <Route path="imports" element={lazyPage(<ImportsPage />)} />
        <Route path="imports/new" element={lazyPage(<ImportWizardPage />)} />
        <Route path="imports/:id" element={lazyPage(<ImportWizardPage />)} />
        <Route path="documents" element={lazyPage(<DocumentsPage />)} />
        <Route path="assistant" element={lazyPage(<AssistantPage />)} />
        <Route
          path="audit"
          element={
            <RequireAction action="audit.read">
              {lazyPage(<AuditPageLazy />)}
            </RequireAction>
          }
        />
        <Route
          path="users"
          element={
            <RequireAction action="user.manage">
              {lazyPage(<UsersPage />)}
            </RequireAction>
          }
        />
        <Route path="403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
