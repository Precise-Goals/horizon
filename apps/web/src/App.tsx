import { lazy, Suspense, type ComponentType } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { RouteMeta } from './components/common/RouteMeta';
import { RootLayout } from './components/layout/RootLayout';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';

const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] }));

const DashboardPage = page(() => import('./pages/DashboardPage'), 'DashboardPage');
const TopologyPage = page(() => import('./pages/TopologyPage'), 'TopologyPage');
const RecoveryPage = page(() => import('./pages/RecoveryPage'), 'RecoveryPage');
const PipelinePage = page(() => import('./pages/PipelinePage'), 'PipelinePage');
const AuditPage = page(() => import('./pages/AuditPage'), 'AuditPage');
const SubscriptionPage = page(() => import('./pages/SubscriptionPage'), 'SubscriptionPage');
const ArchitectPage = page(() => import('./pages/ArchitectPage'), 'ArchitectPage');
const ObservabilityPage = page(() => import('./pages/ObservabilityPage'), 'ObservabilityPage');
const DocsPage = page(() => import('./pages/DocsPage'), 'DocsPage');
const PatentsPage = page(() => import('./pages/PatentsPage'), 'PatentsPage');
const PoliciesPage = page(() => import('./pages/PoliciesPage'), 'PoliciesPage');

export function App() {
  return (
    <AuthProvider>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <RouteMeta />
          <Suspense fallback={<div className="min-h-screen bg-[#FFF8F0]" />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route element={<RootLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/observability" element={<ObservabilityPage />} />
                <Route path="/architect" element={<ArchitectPage />} />
                <Route path="/topology" element={<TopologyPage />} />
                <Route path="/recovery" element={<RecoveryPage />} />
                <Route path="/pipeline" element={<PipelinePage />} />
                <Route path="/audit" element={<AuditPage />} />
                <Route path="/subscription" element={<SubscriptionPage />} />
                <Route path="/docs" element={<DocsPage />} />
                <Route path="/patents" element={<PatentsPage />} />
                <Route path="/policies" element={<PoliciesPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              {/* Old addresses. One URL per page keeps search results clean. */}
              <Route path="/detection" element={<Navigate to="/observability" replace />} />
              <Route path="/monitoring" element={<Navigate to="/observability" replace />} />
              <Route path="/mcp" element={<Navigate to="/docs" replace />} />
              <Route path="/governance/patents" element={<Navigate to="/patents" replace />} />
              <Route path="/governance/policies" element={<Navigate to="/policies" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </AuthProvider>
  );
}

export default App;
