import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { trackActivity } from './features/activity/tracker';
import { AuthProvider } from './features/auth/AuthContext';
import { InquiryProvider } from './features/inquiries/InquiryContext';
import { ThemeProvider } from './features/theme/ThemeContext';
import { AdminPanel } from './pages/AdminPanel';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { ServiceDetail } from './pages/ServiceDetail';
import { Services } from './pages/Services';

function RouteActivityTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    trackActivity({
      eventType: 'page_view',
      category: 'navigation',
      path: pathname,
      summary: `Visited ${pathname}`,
    });
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <RouteActivityTracker />
          <InquiryProvider>
            <Routes>
              <Route path="/login" element={<Login initialMode="login" />} />
              <Route path="/signup" element={<Login initialMode="signup" />} />
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Services />} />
                <Route path="/services/:slug" element={<ServiceDetail />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </InquiryProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
