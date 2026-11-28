import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { InquiryProvider } from '../features/inquiries/InquiryContext';
import { ThemeProvider } from '../features/theme/ThemeContext';
import { Login } from './Login';

function renderLogin(initialPath = '/login') {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <InquiryProvider>
          <Routes>
            <Route path="/login" element={<Login initialMode="login" />} />
            <Route path="/signup" element={<Login initialMode="signup" />} />
          </Routes>
        </InquiryProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Login & Signup page (01 Orion)', () => {
  it('renders Figma Orion content, validates login fields, toggles password visibility, and switches brand slides', async () => {
    const user = userEvent.setup();
    renderLogin();

    expect(document.title).toContain('Client Login');
    expect(
      screen.getByRole('heading', { level: 1, name: /welcome back to converza!/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Automate. Simplify. Grow.')).toBeInTheDocument();

    // Switch brand highlight dot
    await user.click(screen.getByRole('tab', { name: /show highlight 2/i }));
    expect(screen.getByText('Live workflow visibility.')).toBeInTheDocument();

    // Submit empty form triggers inline validation
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByText(/enter a valid work email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();

    // Password toggle works
    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    // Valid submit shows Part A preview notice when backend URL is unset
    await user.type(screen.getByLabelText('Email'), 'alex@northbridge.com');
    await user.type(passwordInput, 'workspace-pass-123');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/preview mode during part a/i);
  });

  it('switches to Create account mode, validates all required signup details, and checks password confirmation', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('tab', { name: /create account/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: /create your client account/i }),
    ).toBeInTheDocument();

    // Empty submit validates all required fields
    await user.click(screen.getByRole('button', { name: /^create account$/i }));
    expect(screen.getByText(/enter your full name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid work email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your company or organization name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid phone or whatsapp number/i)).toBeInTheDocument();
    expect(screen.getByText(/use at least 8 characters/i)).toBeInTheDocument();

    // Fill signup details with mismatched confirm password first
    await user.type(screen.getByLabelText(/full name/i), 'Aakash Verma');
    await user.type(screen.getByLabelText(/work email/i), 'aakash@converza.io');
    await user.type(screen.getByLabelText(/company name/i), 'Converza Ops');
    await user.type(screen.getByLabelText(/phone \/ whatsapp/i), '+91 98765 43210');
    await user.type(screen.getByLabelText(/role \/ job title/i), 'Operations Lead');
    await user.type(screen.getByLabelText(/^password/i), 'StrongPass123');
    await user.type(screen.getByLabelText(/^confirm password/i), 'Mismatch123');

    await user.click(screen.getByRole('button', { name: /^create account$/i }));
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();

    // Fix confirm password -> proceeds cleanly
    const confirmInput = screen.getByLabelText(/^confirm password/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /^create account$/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/preview mode during part a/i);
  }, 15000);

  it('does not render placeholder Google or Apple SSO buttons', () => {
    renderLogin();
    expect(screen.queryByRole('button', { name: /continue with google/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continue with apple/i })).not.toBeInTheDocument();
  });
});
