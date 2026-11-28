import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { SERVICES } from '../../content/services';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { spotlightHandlers } from '../../utils/usePointerGlow';
import { Badge } from '../ui/Badge';
import { Button, LinkButton } from '../ui/Button';
import { ServiceIcon } from './ServiceIcon';

function useShowcasePerView(): number {
  const [perView, setPerView] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 960 ? 2 : 1,
  );

  useEffect(() => {
    const update = () => {
      setPerView(window.innerWidth >= 960 ? 2 : 1);
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return perView;
}

export function ServiceShowcaseSlider() {
  const { openInquiry } = useInquiry();
  const headingId = useId();
  const perView = useShowcasePerView();
  const pointerStartX = useRef<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const maxIndex = Math.max(0, SERVICES.length - perView);
  const safeIndex = Math.min(currentIndex, maxIndex);
  const totalPositions = maxIndex + 1;

  const goPrev = () => setCurrentIndex((prev) => Math.max(0, Math.min(prev, maxIndex) - 1));
  const goNext = () =>
    setCurrentIndex((prev) => Math.min(maxIndex, Math.min(prev, maxIndex) + 1));

  const jumpToServiceIndex = (idx: number) => {
    setCurrentIndex(Math.min(idx, maxIndex));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return;
    if ((event.target as HTMLElement).closest('a, button')) return;
    pointerStartX.current = event.clientX;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    const deltaX = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX < 0) goNext();
    else goPrev();
  };

  return (
    <section
      id="workflow-showcase"
      className="section-block showcase-slider-section"
      aria-labelledby={headingId}
    >
      <div className="container">
        <div className="showcase-slider-head">
          <div className="section-header">
            <span className="eyebrow">Real-world scenarios</span>
            <h2 id={headingId} className="heading-section">
              Slide through how each system works in practice
            </h2>
            <p className="text-body">
              Inspect concrete operational examples—from WhatsApp routing and human-gated outreach
              to Custom CRM pipelines and ERP goods receipt.
            </p>
          </div>

          <div className="reviews-controls" aria-label="Workflow showcase slider controls">
            <span className="reviews-position-text" aria-live="polite">
              {String(safeIndex + 1).padStart(2, '0')} / {String(totalPositions).padStart(2, '0')}
            </span>
            <button
              type="button"
              className="carousel-nav-btn"
              onClick={goPrev}
              disabled={safeIndex === 0}
              aria-label="Previous workflow scenario"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="carousel-nav-btn"
              onClick={goNext}
              disabled={safeIndex >= maxIndex}
              aria-label="Next workflow scenario"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Direct quick-select tabs for instant slide jumping */}
        <div className="showcase-slider-tabs" role="tablist" aria-label="Jump to service scenario">
          {SERVICES.map((service, idx) => {
            const isActive = idx >= safeIndex && idx < safeIndex + perView;
            return (
              <button
                key={service.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`showcase-tab-pill ${isActive ? 'is-active' : ''}`}
                onClick={() => jumpToServiceIndex(idx)}
              >
                <span>{String(idx + 1).padStart(2, '0')}</span>{' '}
                <span>{service.name}</span>
              </button>
            );
          })}
        </div>

        <div
          className="showcase-viewport"
          role="region"
          aria-roledescription="carousel"
          aria-label="Service workflow scenarios"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            pointerStartX.current = null;
          }}
        >
          <div
            className="showcase-track"
            style={{
              transform: `translate3d(-${safeIndex * (100 / perView)}%, 0, 0)`,
              ['--showcase-per-view' as string]: String(perView),
            }}
          >
            {SERVICES.map((service, idx) => {
              const isPlatform = service.iconKey === 'message' || service.iconKey === 'linkedin';
              return (
                <div key={service.slug} className="showcase-slide">
                  <article className="showcase-card spotlight-card" {...spotlightHandlers}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                      <div className="showcase-card-top">
                        <div className="showcase-card-identity">
                          <div
                            className={`service-icon-box ${
                              isPlatform ? 'service-icon-box--platform' : ''
                            }`}
                            style={{ width: 38, height: 38 }}
                            aria-hidden="true"
                          >
                            <ServiceIcon iconKey={service.iconKey} size={18} />
                          </div>
                          <div>
                            <div
                              style={{
                                fontSize: 'var(--font-size-xs)',
                                fontWeight: 700,
                                color: 'var(--color-text-tertiary)',
                              }}
                            >
                              {String(idx + 1).padStart(2, '0')} · {service.name}
                            </div>
                            <div
                              style={{
                                fontSize: 'var(--font-size-xs)',
                                color: 'var(--color-text-secondary)',
                              }}
                            >
                              {service.example.contextLabel}
                            </div>
                          </div>
                        </div>

                        <Badge tone="neutral">{service.category}</Badge>
                      </div>

                      <h3 className="showcase-card-title">{service.example.title}</h3>
                      <p className="showcase-card-summary">{service.example.summary}</p>

                      <div className="showcase-records-list">
                        {service.example.records.map((rec) => (
                          <div key={rec.label} className="showcase-record-chip">
                            <span className="showcase-record-chip-label">{rec.label}</span>
                            <span className="showcase-record-chip-value">{rec.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="showcase-card-footer">
                      <LinkButton
                        to={`/services/${service.slug}`}
                        variant="secondary"
                        size="sm"
                      >
                        <span>Inspect workflow</span>
                        <ArrowRight size={15} className="btn-icon-shift" aria-hidden="true" />
                      </LinkButton>

                      <Button
                        variant="primary"
                        size="sm"
                        onClick={(e) =>
                          openInquiry({
                            service: service.slug,
                            triggerElement: e.currentTarget,
                          })
                        }
                      >
                        Enquire
                      </Button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </div>

        <div className="reviews-dots" role="tablist" aria-label="Choose showcase slide">
          {Array.from({ length: totalPositions }, (_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={safeIndex === idx}
              aria-label={`Show scenario position ${idx + 1} of ${totalPositions}`}
              className={`reviews-dot ${safeIndex === idx ? 'is-active' : ''}`}
              onClick={() => setCurrentIndex(idx)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
