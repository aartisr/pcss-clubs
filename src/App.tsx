import React, { Suspense, lazy, useLayoutEffect, useMemo } from 'react';
import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom';
import { RegistryProvider, useRegistry } from './context/RegistryContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { SavedClubsProvider } from './context/SavedClubsContext';
import { PRIVACY_PAGE, TERMS_PAGE } from './data/legalPages';
import { ProtectedEditorRoute } from './components/ProtectedEditorRoute';
import { RouteScrollManager } from './components/RouteScrollManager';
import { resolveTenantFromRequest } from './middleware/tenantRouting';
const PuckDocumentPage = lazy(() =>
  import('./pages/PuckDocumentPage').then((m) => ({ default: m.PuckDocumentPage }))
);

const ClubSitePage = lazy(() =>
  import('./pages/ClubSitePage').then((m) => ({ default: m.ClubSitePage }))
);
const MySpacePage = lazy(() =>
  import('./pages/MySpacePage').then((m) => ({ default: m.MySpacePage }))
);
const LegalPage = lazy(() =>
  import('./pages/LegalPage').then((m) => ({ default: m.LegalPage }))
);
const SupportPage = lazy(() =>
  import('./pages/SupportPage').then((m) => ({ default: m.SupportPage }))
);

function CampusRoute() {
  const { campusSlug = '' } = useParams<{ campusSlug: string }>();
  return <PuckDocumentPage page={{ kind: 'campus', campusSlug }} />;
}

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0B2240] dark:bg-[#071120] dark:text-white" role="status" aria-live="polite">
      <div className="h-16 bg-[#0B2240]" />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <span aria-hidden="true" className="mb-6 size-12 rounded-full border-4 border-[#DCE5EE] border-t-[#8B1E24] border-r-[#D4AF37] motion-safe:animate-spin dark:border-[#1E3A5F] dark:border-t-[#FCA5A5] dark:border-r-[#D4AF37]" />
        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8B1E24] dark:text-[#FCA5A5]">Pioneer Clubs</p>
        <p className="mt-3 font-display text-2xl font-bold">Opening your page</p>
        <p className="mt-2 text-sm text-[#475569] dark:text-slate-300">Preparing this page for you.</p>
      </div>
    </div>
  );
}

function InitialRouteReady({ children }: { children: React.ReactNode }) {
  useLayoutEffect(() => {
    // This component commits only after the route's lazy modules have resolved.
    document.documentElement.classList.remove('js-loading');
    document.documentElement.classList.remove('js-loading-error');
    document.getElementById('app-loading')?.remove();
  }, []);
  return children;
}

function SubdomainAwareRoot() {
  const { campuses } = useRegistry();
  const campusSlugs = useMemo(() => campuses.map((c) => c.slug), [campuses]);

  const tenant = useMemo(() => {
    if (typeof window === 'undefined') {
      return { mode: 'root' as const };
    }
    return resolveTenantFromRequest(
      window.location.host,
      window.location.pathname,
      new URLSearchParams(window.location.search),
      campusSlugs
    );
  }, [campusSlugs]);

  if (tenant.mode === 'club' && tenant.campusSlug && tenant.clubSlug) {
    return <ClubSitePage forcedCampusSlug={tenant.campusSlug} forcedClubSlug={tenant.clubSlug} />;
  }

  if (tenant.mode === 'campus' && tenant.campusSlug) {
    return <PuckDocumentPage page={{ kind: 'campus', campusSlug: tenant.campusSlug }} />;
  }

  return <PuckDocumentPage page={{ kind: 'home' }} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
      <RegistryProvider>
      <SavedClubsProvider>
        <BrowserRouter>
          <RouteScrollManager />
          <Suspense fallback={<RouteLoadingFallback />}>
            <InitialRouteReady>
            <Routes>
              <Route path="/" element={<SubdomainAwareRoot />} />
              <Route path="/credits" element={<PuckDocumentPage page={{ kind: 'credits' }} />} />
              <Route path="/my" element={<MySpacePage />} />
              <Route path="/my/clubs" element={<MySpacePage view="clubs" />} />
              <Route path="/my/schedule" element={<MySpacePage view="schedule" />} />
              <Route path="/privacy" element={<LegalPage page={PRIVACY_PAGE} />} />
              <Route path="/terms" element={<LegalPage page={TERMS_PAGE} />} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="/campus/:campusSlug" element={<CampusRoute />} />
              <Route
                path="/campus/:campusSlug/clubs/:clubSlug"
                element={<ClubSitePage />}
              />
              <Route path="/sites/:campusSlug/:clubSlug" element={<ClubSitePage />} />
              <Route path="/sites/:tenant" element={<ClubSitePage />} />
              <Route path="/editor" element={<ProtectedEditorRoute />} />
              <Route path="/editor/:campusSlug/:clubSlug" element={<ProtectedEditorRoute />} />
              <Route path="/editor/home" element={<ProtectedEditorRoute />} />
              <Route path="/editor/credits" element={<ProtectedEditorRoute />} />
              <Route path="/editor/campus/:campusSlug" element={<ProtectedEditorRoute />} />
              <Route path="/editor/:tenant" element={<ProtectedEditorRoute />} />
              <Route path="*" element={<SubdomainAwareRoot />} />
            </Routes>
            </InitialRouteReady>
          </Suspense>
        </BrowserRouter>
      </SavedClubsProvider>
      </RegistryProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
