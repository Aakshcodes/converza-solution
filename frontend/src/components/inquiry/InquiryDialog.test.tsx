import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Header } from '../layout/Header';
import { InquiryProvider } from '../../features/inquiries/InquiryContext';
import { ThemeProvider } from '../../features/theme/ThemeContext';
import { InquiryDialog } from './InquiryDialog';

function renderDialogHarness() {
  return render(
    <ThemeProvider>
      <MemoryRouter>
        <InquiryProvider>
          <Header />
          <InquiryDialog />
        </InquiryProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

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
});
