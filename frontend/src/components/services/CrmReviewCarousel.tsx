import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { getDisplayCrmReviews, type CrmReview } from '../../content/crmReviews';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { spotlightHandlers } from '../../utils/usePointerGlow';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Reveal } from '../ui/Reveal';

interface CrmReviewCarouselProps {
  /** Optional override used in automated tests for 0, 1, and multi-review states. */
  reviewsOverride?: ReadonlyArray<CrmReview>;
  forceDevMode?: boolean;
}

function useCardsPerView(): number {
  const [perView, setPerView] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 2 : 1,
  );

  useEffect(() => {
    const update = () => {
      setPerView(window.innerWidth >= 768 ? 2 : 1);
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return perView;
}

export function CrmReviewCarousel({
  reviewsOverride,
  forceDevMode,
}: CrmReviewCarouselProps) {
  const { openInquiry } = useInquiry();
  const headingId = useId();
  const cardsPerView = useCardsPerView();
  const pointerStartX = useRef<number | null>(null);

  const { reviews, isDevPreview } = useMemo(
    () => getDisplayCrmReviews(reviewsOverride, forceDevMode),
    [reviewsOverride, forceDevMode],
  );

  const [currentIndex, setCurrentIndex] = useState(0);

  const visibleCount = reviews.length === 1 ? 1 : Math.min(cardsPerView, reviews.length);
  const maxIndex = Math.max(0, reviews.length - visibleCount);
  const safeIndex = Math.min(currentIndex, maxIndex);
  const totalPositions = maxIndex + 1;
  const showControls = reviews.length > 1 && totalPositions > 1;

  if (reviews.length === 0) {
    return null;
  }

  const goPrev = () => {
    setCurrentIndex((prev) => Math.max(0, Math.min(prev, maxIndex) - 1));
  };

  const goNext = () => {
    setCurrentIndex((prev) => Math.min(maxIndex, Math.min(prev, maxIndex) + 1));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!showControls) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!showControls || event.pointerType === 'mouse') return;
    pointerStartX.current = event.clientX;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!showControls || event.pointerType === 'mouse' || pointerStartX.current === null) return;
    const deltaX = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX < 0) {
      goNext();
    } else {
      goPrev();
    }
  };

  return (
    <Reveal>
      <section
        className="section-block reviews-section"
        aria-labelledby={headingId}
      >
      <div className="container">
        <div className="reviews-header-row">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">Delivered CRM feedback</span>
            <h2 id={headingId} className="heading-section">
              What CRM clients say
            </h2>
            {isDevPreview ? (
              <p className="reviews-dev-note">
                <Badge tone="warn">Preview only (development)</Badge>{' '}
                <span>
                  Hidden on public builds until at least one approved review is added to{' '}
                  <code>frontend/src/content/crmReviews.ts</code>.
                </span>
              </p>
            ) : null}
          </div>

          {showControls ? (
            <div className="reviews-controls" aria-label="Review carousel controls">
              <span className="reviews-position-text" aria-live="polite">
                {safeIndex + 1} of {totalPositions}
              </span>
              <button
                type="button"
                className="carousel-nav-btn"
                onClick={goPrev}
                disabled={safeIndex === 0}
                aria-label="Previous CRM review"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="carousel-nav-btn"
                onClick={goNext}
                disabled={safeIndex >= maxIndex}
                aria-label="Next CRM review"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <div
          className="reviews-viewport"
          role="region"
          aria-roledescription="carousel"
          aria-label="Customer reviews for delivered Custom CRM projects"
          tabIndex={showControls ? 0 : undefined}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            pointerStartX.current = null;
          }}
          onPointerLeave={() => {
            pointerStartX.current = null;
          }}
        >
          <div
            className={`reviews-track ${reviews.length === 1 ? 'reviews-track--single' : ''}`}
            style={{
              transform: `translate3d(-${safeIndex * (100 / visibleCount)}%, 0, 0)`,
              ['--cards-per-view' as string]: String(visibleCount),
            }}
          >
            {reviews.map((review) => (
              <div key={review.id} className="review-slide">
                <article
                  className={`review-slide-card spotlight-card ${
                    isDevPreview ? 'review-slide-card--preview' : ''
                  }`}
                  {...spotlightHandlers}
                >
                  <div className="review-slide-top">
                    <span className="review-quote-icon" aria-hidden="true">
                      <Quote size={18} />
                    </span>
                    {!review.approved ? (
                      <Badge tone="warn">Preview placeholder</Badge>
                    ) : null}
                  </div>

                  <blockquote className="review-quote">“{review.quote}”</blockquote>

                  <footer className="review-attribution">
                    <div className="review-author">{review.attribution}</div>
                    {review.roleOrCompany ? (
                      <div className="review-role">{review.roleOrCompany}</div>
                    ) : null}
                  </footer>
                </article>
              </div>
            ))}
          </div>
        </div>

        {showControls ? (
          <div className="reviews-dots" role="tablist" aria-label="Choose review page">
            {Array.from({ length: totalPositions }, (_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={safeIndex === idx}
                aria-label={`Show review position ${idx + 1} of ${totalPositions}`}
                className={`reviews-dot ${safeIndex === idx ? 'is-active' : ''}`}
                onClick={() => setCurrentIndex(idx)}
              />
            ))}
          </div>
        ) : null}

        <div className="reviews-cta-row">
          <Button
            variant="primary"
            size="md"
            onClick={(e) =>
              openInquiry({
                service: 'custom-crm',
                triggerElement: e.currentTarget,
              })
            }
          >
            Enquire about a custom CRM
          </Button>
        </div>
      </div>
    </section>
    </Reveal>
  );
}
