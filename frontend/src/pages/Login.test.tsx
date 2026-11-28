import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { InquiryProvider } from '../features/inquiries/InquiryContext';
import { ThemeProvider } from '../features/theme/ThemeContext';
import { Login } from './Login';

function renderLogin() {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={['/login']}>
        <InquiryProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
          </Routes>
        </InquiryProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Login page (01 Orion)', () => {
  it('renders Figma Orion content, validates fields, toggles password visibility, and switches brand slides', async () => {
    const user = userEvent.setup();
    renderLogin();

    expect(document.title).toContain('Client Login');
    expect(screen.getByRole('heading', { level: 1, name: /welcome back to converza!/i })).toBeInTheDocument();
    expect(screen.getByText('Automate. Simplify. Grow.')).toBeInTheDocument();

    // Switch brand highlight dot
    await user.click(screen.getByRole('tab', { name: /show highlight 2/i }));
    expect(screen.getByText('Live workflow visibility.')).toBeInTheDocument();

    // Submit empty form triggers inline validation
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/enter a valid work email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();

    // Password toggle works
    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    // Valid submit shows Part A preview notice
    await user.type(screen.getByLabelText('Email'), 'alex@northbridge.com');
    await user.type(passwordInput, 'workspace-pass-123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/preview mode during part a/i);
  });

  it('shows SSO preview notice when clicking Google or Apple', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: /continue with google/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/google single sign-on/i);

    await user.click(screen.getByRole('button', { name: /continue with apple/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/apple single sign-on/i);
  });
});
