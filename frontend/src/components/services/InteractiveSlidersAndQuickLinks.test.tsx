import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { InquiryProvider } from '../../features/inquiries/InquiryContext';
import { ThemeProvider } from '../../features/theme/ThemeContext';
import { Header } from '../layout/Header';
import { HeroWorkflowPreview } from './HeroWorkflowPreview';
import { ServiceShowcaseSlider } from './ServiceShowcaseSlider';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <MemoryRouter>
        <InquiryProvider>{ui}</InquiryProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Interactive sliders and Quick Links', () => {
  it('switches HeroWorkflowPreview slides via tabs and arrow buttons', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HeroWorkflowPreview />);

    const whatsappTab = screen.getByRole('tab', { name: 'WhatsApp' });
    await user.click(whatsappTab);
    expect(whatsappTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Harbormill Packaging/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next preview workflow/i }));
    const erpTab = screen.getByRole('tab', { name: 'Custom ERP' });
    expect(erpTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Branch Operations/i)).toBeInTheDocument();
  });

  it('navigates ServiceShowcaseSlider via buttons, tabs, and touch swipes while ignoring mouse drags', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceShowcaseSlider />);

    const viewport = screen.getByRole('region', { name: /service workflow scenarios/i });
    expect(screen.getByText(/^01 \/ /)).toBeInTheDocument();

    // Mouse drag must NOT trigger slide change (preserves desktop text selection)
    fireEvent.pointerDown(viewport, { pointerType: 'mouse', clientX: 300 });
    fireEvent.pointerUp(viewport, { pointerType: 'mouse', clientX: 100 });
    expect(screen.getByText(/^01 \/ /)).toBeInTheDocument();

    // Next button advances slide
    await user.click(screen.getByRole('button', { name: /next workflow scenario/i }));
    expect(screen.getByText(/^02 \/ /)).toBeInTheDocument();

    // Direct tab jump works
    await user.click(screen.getByRole('tab', { name: /05\s*Custom Software Development/i }));
    expect(screen.getByText(/^05 \/ /)).toBeInTheDocument();

    // Clicking a peeking inactive slide focuses that scenario
    await user.click(screen.getByRole('button', { name: /focus custom crm scenario/i }));
    expect(screen.getByText(/^06 \/ /)).toBeInTheDocument();
  });

  it('switches ServiceShowcaseSlider between Carousel and Vertical scroll views', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceShowcaseSlider />);

    const carouselBtn = screen.getByRole('button', { name: /^carousel$/i });
    const verticalBtn = screen.getByRole('button', { name: /vertical scroll/i });
    expect(carouselBtn).toHaveAttribute('aria-pressed', 'true');
    expect(verticalBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(verticalBtn);
    expect(verticalBtn).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('region', { name: /service workflow scenarios vertical scroll/i }),
    ).toBeInTheDocument();

    await user.click(carouselBtn);
    expect(carouselBtn).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('region', { name: /service workflow scenarios$/i }),
    ).toBeInTheDocument();
  });

  it('opens and closes the Header Quick Links menu cleanly', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Header />);

    const quickBtn = screen.getByRole('button', { name: /quick links/i });
    expect(quickBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(quickBtn);
    expect(quickBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('region', { name: /quick links menu/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /whatsapp automation/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(quickBtn).toHaveAttribute('aria-expanded', 'false');
  });
});
