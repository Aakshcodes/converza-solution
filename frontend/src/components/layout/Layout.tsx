import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { InquiryDialog } from '../inquiry/InquiryDialog';
import { ScrollProgressBar } from '../ui/ScrollProgressBar';
import { Footer } from './Footer';
import { Header } from './Header';
import { InteractiveGridBackdrop } from './InteractiveGridBackdrop';
import { NightGaussBackdrop } from './NightGaussBackdrop';
import { QuickUtilityDock } from './QuickUtilityDock';

export function Layout() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.replace(/^#/, '');
      const rafId = window.requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      return () => window.cancelAnimationFrame(rafId);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [pathname, hash]);

  return (
    <div className="layout-root" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <NightGaussBackdrop />
      <InteractiveGridBackdrop />
      <ScrollProgressBar />

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Header />

      <main id="main-content" style={{ flex: 1, position: 'relative', zIndex: 1 }}>
        <Outlet />
      </main>

      <Footer />
      <QuickUtilityDock />
      <InquiryDialog />
    </div>
  );
}
