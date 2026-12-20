/* Routes of the site: "/" home, "/app" repair guide, "/login" account page,
   "/history" the signed-in person's past photos, "/history/:id" one of them in full. */
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LangProvider } from './context/LangContext';

// every page is loaded when first visited (keeps the 3D code out of the login page)
const HomePage = lazy(() => import('./pages/HomePage'));
const RepairPage = lazy(() => import('./pages/RepairPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const HistoryDetailPage = lazy(() => import('./pages/HistoryDetailPage'));

/* a new page starts at the top (a #link inside a page is left alone) */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <LangProvider>
        <AuthProvider>
          <ScrollToTop />
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/app" element={<RepairPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/history/:id" element={<HistoryDetailPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </LangProvider>
    </BrowserRouter>
  );
}
