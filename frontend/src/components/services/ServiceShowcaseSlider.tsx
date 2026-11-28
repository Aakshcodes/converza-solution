import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GalleryHorizontalEnd,
  Rows3,
} from 'lucide-react';
import { SERVICES, type ServiceOffering, type ServiceSlug } from '../../content/services';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { spotlightHandlers } from '../../utils/usePointerGlow';
import { Badge } from '../ui/Badge';
import { Button, LinkButton } from '../ui/Button';
import { ServiceIcon } from './ServiceIcon';

type ShowcaseMode = 'carousel' | 'vertical';

interface ShowcaseCardContentProps {
  service: ServiceOffering;
  idx: number;
  isActive: boolean;
  onEnquire: (serviceSlug: ServiceSlug, triggerElement: HTMLButtonElement) => void;
}

function ShowcaseCardContent({
  service,
  idx,
  isActive,
  onEnquire,
}: ShowcaseCardContentProps) {
  const isPlatform = service.iconKey === 'message' || service.iconKey === 'linkedin';
  const previewSteps = service.workflowSteps.slice(0, 3);

  return (
    <article
      className={`showcase-card spotlight-card ${isActive ? 'is-active' : ''}`}
      aria-hidden={!isActive}
      {...spotlightHandlers}
    >
      <div className="showcase-card-body">
        <div className="showcase-card-top">
          <div className="showcase-card-identity">
            <div
              className={`service-icon-box ${isPlatform ? 'service-icon-box--platform' : ''}`}
              style={{ width: 40, height: 40 }}
              aria-hidden="true"
            >
              <ServiceIcon iconKey={service.iconKey} size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="showcase-card-kicker">
                {String(idx + 1).padStart(2, '0')} · {service.name}
              </div>
              <div className="showcase-card-context">{service.example.contextLabel}</div>
            </div>
          </div>

          <Badge tone="neutral">{service.category}</Badge>
        </div>

        <h3 className="showcase-card-title">{service.example.title}</h3>
        <p className="showcase-card-summary">{service.example.summary}</p>

        {/* Compact 3-step live flow preview */}
        <div className="showcase-mini-flow" aria-label="Core workflow sequence">
          {previewSteps.map((step, stepIdx) => (
            <div key={step.stepNumber} className="showcase-mini-step">
              <span className="showcase-mini-step-num">{step.stepNumber}</span>
              <span className="showcase-mini-step-title">{step.title}</span>
              {stepIdx < previewSteps.length - 1 ? (
                <ArrowRight
                  size={12}
                  className="showcase-mini-step-arrow"
                  aria-hidden="true"
                />
              ) : null}
            </div>
          ))}
        </div>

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
          tabIndex={isActive ? undefined : -1}
        >
          <span>Inspect workflow</span>
          <ArrowRight size={15} className="btn-icon-shift" aria-hidden="true" />
        </LinkButton>

        <Button
          variant="primary"
          size="sm"
          tabIndex={isActive ? undefined : -1}
          onClick={(e) => onEnquire(service.slug, e.currentTarget)}
        >
          Enquire
        </Button>
      </div>
    </article>
  );
}

export function ServiceShowcaseSlider() {
  const { openInquiry } = useInquiry();
  const headingId = useId();
  const pointerStartX = useRef<number | null>(null);
  const verticalCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ShowcaseMode>('carousel');

  const totalPositions = SERVICES.length;
  const maxIndex = Math.max(0, totalPositions - 1);
  const safeIndex = Math.min(currentIndex, maxIndex);

  const selectIndex = (nextIdx: number, scrollVertical = false) => {
    const clamped = Math.max(0, Math.min(maxIndex, nextIdx));
    setCurrentIndex(clamped);
    if (scrollVertical && viewMode === 'vertical') {
      verticalCardRefs.current[clamped]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  };

  const goPrev = () => selectIndex(safeIndex - 1, true);
  const goNext = () => selectIndex(safeIndex + 1, true);

  useEffect(() => {
    if (viewMode !== 'vertical' || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx: number | null = null;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const rawIdx = (entry.target as HTMLElement).dataset.showcaseIndex;
            if (rawIdx !== undefined) {
              bestRatio = entry.intersectionRatio;
              bestIdx = Number(rawIdx);
            }
          }
        }
        if (bestIdx !== null && !Number.isNaN(bestIdx)) {
          setCurrentIndex(bestIdx);
        }
      },
      {
        threshold: [0.35, 0.6, 0.85],
        rootMargin: '-18% 0px -28% 0px',
      },
    );

    for (const el of verticalCardRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [viewMode]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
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

  const handleEnquire = (serviceSlug: ServiceSlug, triggerElement: HTMLButtonElement) => {
    openInquiry({
      service: serviceSlug,
      triggerElement,
    });
  };

  const getSlideStateClass = (idx: number): string => {
    const offset = idx - safeIndex;
    if (offset === 0) return 'is-active';
    if (offset === -1) return 'is-prev';
    if (offset === 1) return 'is-next';
    return offset < 0 ? 'is-far-prev' : 'is-far-next';
  };

  const progressRatio = (safeIndex + 1) / totalPositions;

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

          <div className="showcase-controls-cluster">
            <div className="showcase-mode-switch" role="group" aria-label="Showcase view mode">
              <button
                type="button"
                className={`showcase-mode-btn ${viewMode === 'carousel' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'carousel'}
                onClick={() => setViewMode('carousel')}
              >
                <GalleryHorizontalEnd size={14} aria-hidden="true" />
                <span>Carousel</span>
              </button>
              <button
                type="button"
                className={`showcase-mode-btn ${viewMode === 'vertical' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'vertical'}
                onClick={() => setViewMode('vertical')}
              >
                <Rows3 size={14} aria-hidden="true" />
                <span>Vertical scroll</span>
              </button>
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
        </div>

        {/* Direct quick-select tabs for instant slide jumping */}
        <div className="showcase-slider-tabs" role="tablist" aria-label="Jump to service scenario">
          {SERVICES.map((service, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={service.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`showcase-tab-pill ${isActive ? 'is-active' : ''}`}
                onClick={() => selectIndex(idx, true)}
              >
                <span>{String(idx + 1).padStart(2, '0')}</span>{' '}
                <span>{service.name}</span>
              </button>
            );
          })}
        </div>

        {viewMode === 'carousel' ? (
          <>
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
                  transform: `translate3d(calc((100% - var(--showcase-slide-width, 100%)) / 2 - ${safeIndex} * var(--showcase-slide-width, 100%)), 0, 0)`,
                }}
              >
                {SERVICES.map((service, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <div
                      key={service.slug}
                      className={`showcase-slide ${getSlideStateClass(idx)}`}
                    >
                      <ShowcaseCardContent
                        service={service}
                        idx={idx}
                        isActive={isActive}
                        onEnquire={handleEnquire}
                      />
                      {!isActive ? (
                        <button
                          type="button"
                          className="showcase-slide-scrim"
                          aria-label={`Focus ${service.name} scenario`}
                          onClick={() => selectIndex(idx)}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="showcase-progress-wrap" aria-hidden="true">
              <div
                className="showcase-progress-fill"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>

            <div className="reviews-dots" role="tablist" aria-label="Choose showcase slide">
              {SERVICES.map((service, idx) => (
                <button
                  key={service.slug}
                  type="button"
                  role="tab"
                  aria-selected={safeIndex === idx}
                  aria-label={`Show scenario position ${idx + 1} of ${totalPositions}`}
                  className={`reviews-dot ${safeIndex === idx ? 'is-active' : ''}`}
                  onClick={() => selectIndex(idx)}
                />
              ))}
            </div>
          </>
        ) : (
          <div
            className="showcase-vertical-layout"
            role="region"
            aria-label="Service workflow scenarios vertical scroll"
          >
            <aside className="showcase-vertical-rail" aria-label="Systems index">
              <div className="showcase-vertical-rail-head">
                <span>System index</span>
                <span>
                  {String(safeIndex + 1).padStart(2, '0')} / {String(totalPositions).padStart(2, '0')}
                </span>
              </div>
              <div className="showcase-vertical-rail-list">
                {SERVICES.map((service, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={service.slug}
                      type="button"
                      className={`showcase-rail-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => selectIndex(idx, true)}
                    >
                      <span className="showcase-rail-num">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="showcase-rail-meta">
                        <span className="showcase-rail-name">{service.name}</span>
                        <span className="showcase-rail-cat">{service.category}</span>
                      </span>
                      <ArrowRight size={13} className="showcase-rail-arrow" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="showcase-vertical-stack">
              {SERVICES.map((service, idx) => (
                <div
                  key={service.slug}
                  ref={(el) => {
                    verticalCardRefs.current[idx] = el;
                  }}
                  data-showcase-index={idx}
                  className={`showcase-vertical-item ${idx === safeIndex ? 'is-active' : ''}`}
                >
                  <ShowcaseCardContent
                    service={service}
                    idx={idx}
                    isActive
                    onEnquire={handleEnquire}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
