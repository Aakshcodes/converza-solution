import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Layout } from './components/layout/Layout';
import { InquiryProvider } from './features/inquiries/InquiryContext';
import { ThemeProvider } from './features/theme/ThemeContext';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { ServiceDetail } from './pages/ServiceDetail';
import { Services } from './pages/Services';

function renderRoute(initialPath: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <InquiryProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<Services />} />
              <Route path="/services/:slug" element={<ServiceDetail />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </InquiryProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('App routes, filtering, and theme toggle', () => {
  it('updates document.title per route and renders service details cleanly', () => {
    renderRoute('/services/custom-crm');
    expect(document.title).toContain('Custom CRM');
    expect(screen.getByRole('heading', { level: 1, name: 'Custom CRM' })).toBeInTheDocument();
  });

  it('filters services by category on /services', async () => {
    const user = userEvent.setup();
    renderRoute('/services');
    expect(document.title).toContain('Services');

    await user.click(screen.getByRole('button', { name: 'Lead Operations' }));
    expect(screen.getByRole('button', { name: 'Lead Operations' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const main = screen.getByRole('main');
    expect(within(main).getByText('Find Your Leads')).toBeInTheDocument();
    expect(within(main).queryByText('Custom ERP')).not.toBeInTheDocument();
  });

  it('toggles light/dark theme and persists preference', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    const toggle = screen.getByRole('switch', { name: /switch to night mode/i });
    await user.click(toggle);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('converza-theme')).toBe('dark');
    expect(document.querySelector('canvas.interactive-grid-canvas')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('renders helpful 404 page for unknown slugs', () => {
    renderRoute('/services/non-existent-service');
    expect(document.title).toContain('Service Not Found');
    expect(screen.getByRole('heading', { name: /we could not find that page/i })).toBeInTheDocument();
  });
});
