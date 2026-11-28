import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { CrmReview } from '../../content/crmReviews';
import { InquiryProvider } from '../../features/inquiries/InquiryContext';
import { CrmReviewCarousel } from './CrmReviewCarousel';

const SAMPLE_REVIEWS: ReadonlyArray<CrmReview> = [
  { id: 'r1', quote: 'First CRM quote', attribution: 'Alice', roleOrCompany: 'Ops Lead', approved: true },
  { id: 'r2', quote: 'Second CRM quote', attribution: 'Bob', roleOrCompany: 'Sales VP', approved: true },
  { id: 'r3', quote: 'Third CRM quote', attribution: 'Carol', roleOrCompany: 'Director', approved: true },
];

function renderCarousel(reviews: ReadonlyArray<CrmReview>) {
  return render(
    <MemoryRouter>
      <InquiryProvider>
        <CrmReviewCarousel reviewsOverride={reviews} forceDevMode={false} />
      </InquiryProvider>
    </MemoryRouter>,
  );
}

describe('CrmReviewCarousel', () => {
  it('renders nothing when there are zero approved reviews', () => {
    const { container } = renderCarousel([]);
    expect(container.firstChild).toBeNull();
  });

  it('renders a single card without navigation controls when only one review is approved', () => {
    renderCarousel([SAMPLE_REVIEWS[0]]);
    expect(screen.getByText(/first crm quote/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next crm review/i })).not.toBeInTheDocument();
  });

  it('navigates via buttons and touch swipes, while ignoring desktop mouse selection drags', async () => {
    const user = userEvent.setup();
    renderCarousel(SAMPLE_REVIEWS);

    const viewport = screen.getByRole('region', {
      name: /customer reviews for delivered custom crm projects/i,
    });
    expect(screen.getByText('1 of 2')).toBeInTheDocument();

    // Regression check for BUG-11: mouse drag must NOT trigger slide change
    fireEvent.pointerDown(viewport, { pointerType: 'mouse', clientX: 300 });
    fireEvent.pointerUp(viewport, { pointerType: 'mouse', clientX: 100 });
    expect(screen.getByText('1 of 2')).toBeInTheDocument();

    // Touch swipe left advances slide
    fireEvent.pointerDown(viewport, { pointerType: 'touch', clientX: 300 });
    fireEvent.pointerUp(viewport, { pointerType: 'touch', clientX: 100 });
    expect(screen.getByText('2 of 2')).toBeInTheDocument();

    // Previous button returns to slide 1
    await user.click(screen.getByRole('button', { name: /previous crm review/i }));
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
  });
});
