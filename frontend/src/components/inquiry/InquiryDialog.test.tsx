import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../features/auth/AuthContext';
import { Header } from '../layout/Header';
import { InquiryProvider } from '../../features/inquiries/InquiryContext';
import { ThemeProvider } from '../../features/theme/ThemeContext';
import { InquiryDialog } from './InquiryDialog';

function renderDialogHarness(options?: { withAuth?: boolean }) {
  const core = (
    <MemoryRouter>
      <InquiryProvider>
        <Header />
        <InquiryDialog />
      </InquiryProvider>
    </MemoryRouter>
  );

  return render(
    <ThemeProvider>{options?.withAuth ? <AuthProvider>{core}</AuthProvider> : core}</ThemeProvider>,
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('InquiryDialog & MobileNav focus/scroll lifecycle', () => {
  it('focuses the service select on open, validates errors, and restores focus to service select on Edit details', async () => {
    const user = userEvent.setup();
    renderDialogHarness();

    const openButtons = screen.getAllByRole('button', { name: /make an inquiry/i });
    await user.click(openButtons[0]);

    const serviceSelect = screen.getByLabelText(/service focus/i);
    expect(serviceSelect).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    // Submit empty form -> should focus Contact number and preserve hint + error in aria-describedby
    await user.click(screen.getByRole('button', { name: /review inquiry/i }));
    const phoneInput = screen.getByLabelText(/contact number/i);
    expect(phoneInput).toHaveFocus();
    expect(phoneInput).toHaveAttribute('aria-invalid', 'true');
    const describedBy = phoneInput.getAttribute('aria-describedby') ?? '';
    expect(describedBy).toContain('-hint');
    expect(describedBy).toContain('-error');

    // Fill valid values and advance to review
    await user.type(phoneInput, '+1 555 234 5678');
    await user.type(screen.getByLabelText(/work email/i), 'alex@company.com');
    await user.type(screen.getByLabelText(/company name/i), 'Northbridge Logistics');
    await user.type(
      screen.getByLabelText(/message/i),
      'Automate inbound WhatsApp leads into a structured pipeline.',
    );

    await user.click(screen.getByRole('button', { name: /review inquiry/i }));
    expect(screen.getByRole('heading', { name: /review your inquiry/i })).toHaveFocus();

    // Regression check for BUG-03: Edit details must focus Service focus select, NOT Close X button
    await user.click(screen.getByRole('button', { name: /edit details/i }));
    expect(screen.getByLabelText(/service focus/i)).toHaveFocus();

    // Clear resets text fields while keeping service select focused
    await user.click(screen.getByRole('button', { name: /clear/i }));
    expect(screen.getByLabelText(/work email/i)).toHaveValue('');
  });

  it('restores focus to the persistent menu trigger and unlocks body scroll when opened from MobileNav', async () => {
    const user = userEvent.setup();
    renderDialogHarness();

    const menuButton = screen.getByRole('button', { name: /open navigation menu/i });
    await user.click(menuButton);
    expect(document.body.style.overflow).toBe('hidden');

    // Regression check: MobileNav must render outside <header> (portaled to body) so header backdrop-filter never clips it
    const mobileDrawer = document.getElementById('mobile-navigation-drawer');
    expect(mobileDrawer).toBeInTheDocument();
    expect(mobileDrawer?.closest('header')).toBeNull();

    // Both Log in and Sign up options must be clearly visible inside MobileNav
    const drawerScope = within(mobileDrawer!);
    expect(drawerScope.getByRole('link', { name: /^log in$/i })).toHaveAttribute('href', '/login');
    expect(drawerScope.getByRole('link', { name: /^sign up$/i })).toHaveAttribute('href', '/signup');

    const drawerInquiryButton = screen
      .getAllByRole('button', { name: /make an inquiry/i })
      .find((btn) => btn.closest('#mobile-navigation-drawer'));
    expect(drawerInquiryButton).toBeDefined();

    await user.click(drawerInquiryButton!);
    expect(screen.queryByRole('dialog', { name: /mobile navigation/i })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    // Close inquiry dialog -> focus returns to persistent menu button & body scroll unlocks
    await user.click(screen.getByRole('button', { name: /close inquiry dialog/i }));
    expect(menuButton).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('opens login/signup popup for guests, auto-fills inquiry after signup, allows editing, and submits edited values', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:4000');

    let capturedInquiryBody: Record<string, unknown> | null = null;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/auth/signup')) {
        return new Response(
          JSON.stringify({
            token: 'test-session-token',
            user: {
              id: 'usr_101',
              fullName: 'Riya Sharma',
              workEmail: 'riya@acme.io',
              companyName: 'Acme Corp',
              phoneNumber: '+91 9876543210',
              jobTitle: 'Founder',
              role: 'user',
              createdAt: '2026-11-28T18:00:00.000Z',
              lastLoginAt: '2026-11-28T18:00:00.000Z',
              lastVisitAt: '2026-11-28T18:00:00.000Z',
            },
            inquiries: [],
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/inquiries')) {
        capturedInquiryBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            id: 'inq_202',
            status: 'received',
            receivedAt: '2026-11-28T18:05:00.000Z',
            emailStatus: 'sent',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/auth/me')) {
        return new Response(
          JSON.stringify({
            user: {
              id: 'usr_101',
              fullName: 'Riya Sharma',
              workEmail: 'riya@acme.io',
              companyName: 'Acme Corp',
              phoneNumber: '+91 9876543210',
              jobTitle: 'Founder',
              role: 'user',
              createdAt: '2026-11-28T18:00:00.000Z',
              lastLoginAt: '2026-11-28T18:00:00.000Z',
              lastVisitAt: '2026-11-28T18:00:00.000Z',
            },
            inquiries: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const user = userEvent.setup();
    renderDialogHarness({ withAuth: true });

    const openButtons = screen.getAllByRole('button', { name: /make an inquiry/i });
    await user.click(openButtons[0]);

    // Unauthenticated user gets Login / Signup gate popup first
    expect(screen.getByRole('heading', { name: /sign in to continue/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/service focus/i)).not.toBeInTheDocument();

    // Switch to Create account tab inside popup
    await user.click(screen.getByRole('tab', { name: /create account/i }));
    await user.type(screen.getByLabelText(/full name/i), 'Riya Sharma');
    await user.type(screen.getByLabelText(/work email/i), 'riya@acme.io');
    await user.type(screen.getByLabelText(/company name/i), 'Acme Corp');
    await user.type(screen.getByLabelText(/phone \/ whatsapp/i), '+91 9876543210');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret123');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'Secret123');

    await user.click(screen.getByRole('button', { name: /create account & continue/i }));

    // After signup, inquiry form opens automatically with pre-filled details
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /make an inquiry/i })).toBeInTheDocument();
    });

    const phoneInput = screen.getByLabelText(/contact number/i);
    const emailInput = screen.getByLabelText(/work email/i);
    const companyInput = screen.getByLabelText(/company name/i);

    expect(phoneInput).toHaveValue('+91 9876543210');
    expect(emailInput).toHaveValue('riya@acme.io');
    expect(companyInput).toHaveValue('Acme Corp');

    // User can edit the pre-filled values freely
    await user.clear(companyInput);
    await user.type(companyInput, 'Acme Global');
    await user.clear(emailInput);
    await user.type(emailInput, 'team@acme.io');
    await user.type(screen.getByLabelText(/message/i), 'Need WhatsApp workflow automation setup.');

    await user.click(screen.getByRole('button', { name: /review inquiry/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /inquiry received/i })).toBeInTheDocument();
    });

    expect(capturedInquiryBody).toMatchObject({
      contactNumber: '+91 9876543210',
      workEmail: 'team@acme.io',
      companyName: 'Acme Global',
      message: 'Need WhatsApp workflow automation setup.',
    });
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('opens inquiry directly for signed-in users with pre-filled editable fields and profile reset', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:4000');
    window.localStorage.setItem('converza-auth-token', 'existing-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/auth/me')) {
        return new Response(
          JSON.stringify({
            user: {
              id: 'usr_202',
              fullName: 'Alex Rivera',
              workEmail: 'alex@northbridge.io',
              companyName: 'Northbridge Logistics',
              phoneNumber: '+1 555 234 5678',
              jobTitle: 'COO',
              role: 'user',
              createdAt: '2026-11-28T18:00:00.000Z',
              lastLoginAt: '2026-11-28T18:00:00.000Z',
              lastVisitAt: '2026-11-28T18:00:00.000Z',
            },
            inquiries: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const user = userEvent.setup();
    renderDialogHarness({ withAuth: true });

    // Wait for AuthProvider session restore to complete
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'http://localhost:4000/api/auth/me',
        expect.any(Object),
      );
    });

    const openButtons = screen.getAllByRole('button', { name: /make an inquiry/i });
    await user.click(openButtons[0]);

    // Skips auth gate and opens inquiry form pre-filled
    expect(screen.getByRole('heading', { name: /make an inquiry/i })).toBeInTheDocument();
    const emailInput = screen.getByLabelText(/work email/i);
    expect(emailInput).toHaveValue('alex@northbridge.io');

    // Editing shows "Reset to account details" and clicking it restores profile value
    await user.clear(emailInput);
    await user.type(emailInput, 'custom@northbridge.io');
    expect(emailInput).toHaveValue('custom@northbridge.io');

    await user.click(screen.getByRole('button', { name: /reset to account details/i }));
    expect(emailInput).toHaveValue('alex@northbridge.io');
  });
});
