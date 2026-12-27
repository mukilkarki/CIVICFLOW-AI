import { AppShell } from './components/layout/AppShell';
import { AIIntelligenceCenter } from './components/pages/AIIntelligenceCenter';
import { AnalyticsPage } from './components/pages/AnalyticsPage';
import { AuthPage } from './components/pages/AuthPage';
import { AuthorityDashboard } from './components/pages/AuthorityDashboard';
import { CitizenDashboard } from './components/pages/CitizenDashboard';
import { CityMapPage } from './components/pages/CityMapPage';
import { ComplaintTrackingPage } from './components/pages/ComplaintTrackingPage';
import { IncidentDetailPage } from './components/pages/IncidentDetailPage';
import { LandingPage } from './components/pages/LandingPage';
import { ReportIssuePage } from './components/pages/ReportIssuePage';
import { SettingsPage } from './components/pages/SettingsPage';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { CivicProvider, useCivic } from './context/CivicContext';

function CivicRouter() {
  const { view } = useCivic();

  if (view === 'landing') return <LandingPage />;
  if (view === 'auth') return <AuthPage />;

  return (
    <AppShell>
      {view === 'citizen_dashboard' && <CitizenDashboard />}
      {view === 'report' && <ReportIssuePage />}
      {view === 'tracking' && <ComplaintTrackingPage />}
      {view === 'authority_dashboard' && <AuthorityDashboard />}
      {view === 'map' && <CityMapPage />}
      {view === 'intelligence' && <AIIntelligenceCenter />}
      {view === 'incident_detail' && <IncidentDetailPage />}
      {view === 'analytics' && <AnalyticsPage />}
      {view === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CivicProvider>
        <CivicRouter />
      </CivicProvider>
    </ErrorBoundary>
  );
}
