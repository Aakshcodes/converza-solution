import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { InquiryProvider } from './features/inquiries/InquiryContext';
import { ThemeProvider } from './features/theme/ThemeContext';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { ServiceDetail } from './pages/ServiceDetail';
import { Services } from './pages/Services';

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <InquiryProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<Services />} />
              <Route path="/services/:slug" element={<ServiceDetail />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </InquiryProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
