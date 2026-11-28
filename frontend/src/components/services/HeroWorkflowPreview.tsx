import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Layers,
  MessageSquare,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../content/brand';
import { Badge } from '../ui/Badge';

interface HeroSlideStep {
  readonly icon: 'inbox' | 'user' | 'calendar' | 'message' | 'layers' | 'check' | 'shield';
  readonly kicker: string;
  readonly badgeText: string;
  readonly badgeTone: 'neutral' | 'success' | 'warn' | 'info';
  readonly title: string;
  readonly meta: string;
  readonly highlight?: boolean;
}

interface HeroWorkflowSlide {
  readonly id: string;
  readonly shortLabel: string;
  readonly serviceSlug: string;
  readonly headerBadge: string;
  readonly headerSub: string;
  readonly panelTag: string;
  readonly footerLeft: string;
  readonly footerRight: string;
  readonly steps: ReadonlyArray<HeroSlideStep>;
}

const HERO_WORKFLOW_SLIDES: ReadonlyArray<HeroWorkflowSlide> = [
  {
    id: 'crm',
    shortLabel: 'Custom CRM',
    serviceSlug: 'custom-crm',
    headerBadge: 'Example workflow',
    headerSub: 'Illustrative lead record',
    panelTag: 'Pipeline Preview',
    footerLeft: 'Illustrative example of Converza intake routing',
    footerRight: 'Stage age tracked',
    steps: [
      {
        icon: 'inbox',
        kicker: '1. Inbound inquiry captured',
        badgeText: 'Example',
        badgeTone: 'neutral',
        title: 'Northbridge Logistics — Custom CRM request',
        meta: 'Source: Website inquiry · Requested pipeline & WhatsApp follow-up sync',
      },
      {
        icon: 'user',
        kicker: '2. Routed to lead owner',
        badgeText: 'Assigned',
        badgeTone: 'success',
        title: 'Owner: Priya Nair · Commercial Accounts',
        meta: 'Stage: Qualified Inquiry · Full message & contact record attached',
      },
      {
        icon: 'calendar',
        kicker: '3. Next action scheduled',
        badgeText: 'Due Next',
        badgeTone: 'warn',
        title: 'Next action: Scope review call',
        meta: 'Follow-up reminder visible to rep and manager so the inquiry does not stall.',
        highlight: true,
      },
    ],
  },
  {
    id: 'whatsapp',
    shortLabel: 'WhatsApp',
    serviceSlug: 'whatsapp-automation',
    headerBadge: 'Opted-in intake',
    headerSub: 'Guided chat routing',
    panelTag: 'Messaging Flow',
    footerLeft: 'Human fallback triggered for custom quotes',
    footerRight: 'Zero bot loops',
    steps: [
      {
        icon: 'message',
        kicker: '1. Opted-in message arrives',
        badgeText: 'Inbound',
        badgeTone: 'neutral',
        title: 'Harbormill Packaging — Bulk quote chat',
        meta: 'Entry: Website WhatsApp CTA · Region & company captured automatically',
      },
      {
        icon: 'layers',
        kicker: '2. Intent & region matched',
        badgeText: 'Routed',
        badgeTone: 'info',
        title: 'West Regional Sales Queue · Priority',
        meta: 'Multi-item pricing flagged for human review instead of auto-estimating',
      },
      {
        icon: 'user',
        kicker: '3. Seamless team takeover',
        badgeText: 'Owner Ready',
        badgeTone: 'success',
        title: 'R. Mehta notified with full chat context',
        meta: 'Rep replies directly in shared inbox without asking the buyer to repeat details.',
        highlight: true,
      },
    ],
  },
  {
    id: 'erp',
    shortLabel: 'Custom ERP',
    serviceSlug: 'custom-erp',
    headerBadge: 'Approval ledger',
    headerSub: 'Procurement to finance',
    panelTag: '3-Way Match',
    footerLeft: 'Inventory & finance stay aligned per branch',
    footerRight: 'Audit trail logged',
    steps: [
      {
        icon: 'layers',
        kicker: '1. Branch purchase request',
        badgeText: 'PR-2041',
        badgeTone: 'neutral',
        title: 'Branch Operations · 50 raw material units',
        meta: 'Budget check passed · Routed by spend threshold to Operations Director',
      },
      {
        icon: 'shield',
        kicker: '2. Warehouse goods receipt',
        badgeText: '48 / 50 Recv',
        badgeTone: 'warn',
        title: 'Partial delivery logged at Dock B',
        meta: 'On-hand stock incremented by +48 immediately; 2-unit backorder flagged',
      },
      {
        icon: 'check',
        kicker: '3. Finance 3-way match queued',
        badgeText: 'Verified',
        badgeTone: 'success',
        title: 'PO + GRN + invoice variance ready for payment',
        meta: 'Finance sees exact 2-unit variance before releasing vendor settlement.',
        highlight: true,
      },
    ],
  },
];

function renderStepIcon(icon: HeroSlideStep['icon']) {
  switch (icon) {
    case 'inbox':
      return <Inbox size={14} aria-hidden="true" />;
    case 'user':
      return <UserCheck size={14} aria-hidden="true" />;
    case 'calendar':
      return <CalendarClock size={14} aria-hidden="true" />;
    case 'message':
      return <MessageSquare size={14} aria-hidden="true" />;
    case 'layers':
      return <Layers size={14} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck size={14} aria-hidden="true" />;
    case 'check':
      return <CheckCircle2 size={14} aria-hidden="true" />;
  }
}

export function HeroWorkflowPreview() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const pointerStartX = useRef<number | null>(null);

  const totalSlides = HERO_WORKFLOW_SLIDES.length;

  useEffect(() => {
    if (isPaused) return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [isPaused, totalSlides]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % totalSlides);

  const activeSlide = HERO_WORKFLOW_SLIDES[activeIndex];

  return (
    <aside
      className="hero-showcase"
      aria-label="Converza Solutions brand visual and interactive workflow preview slider"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      <div className="hero-showcase-brand">
        <img
          src={BRAND.wideLogoSrc}
          alt={BRAND.wideLogoAlt}
          width={BRAND.wideLogoDimensions.width}
          height={BRAND.wideLogoDimensions.height}
          className="hero-showcase-logo"
          decoding="async"
        />
      </div>

      <div className="hero-switcher-bar">
        <div className="hero-switcher-tabs" role="tablist" aria-label="Choose preview workflow">
          {HERO_WORKFLOW_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={activeIndex === idx}
              className={`hero-switcher-tab ${activeIndex === idx ? 'is-active' : ''}`}
              onClick={() => setActiveIndex(idx)}
            >
              {slide.shortLabel}
            </button>
          ))}
        </div>

        <div className="hero-switcher-arrows">
          <button
            type="button"
            className="hero-switcher-arrow"
            onClick={goPrev}
            aria-label="Previous preview workflow"
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hero-switcher-arrow"
            onClick={goNext}
            aria-label="Next preview workflow"
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className="hero-slider-viewport"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') return;
          pointerStartX.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (pointerStartX.current === null) return;
          const delta = e.clientX - pointerStartX.current;
          pointerStartX.current = null;
          if (Math.abs(delta) < 36) return;
          if (delta < 0) goNext();
          else goPrev();
        }}
        onPointerCancel={() => {
          pointerStartX.current = null;
        }}
      >
        <div
          className="hero-slider-track"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {HERO_WORKFLOW_SLIDES.map((slide) => (
            <div key={slide.id} className="hero-slider-slide">
              <div className="hero-showcase-panel">
                <div className="example-panel-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Badge tone="info">{slide.headerBadge}</Badge>
                    <span
                      style={{
                        fontSize: 'var(--font-size-xs)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {slide.headerSub}
                    </span>
                  </div>
                  <Badge tone="neutral">{slide.panelTag}</Badge>
                </div>

                <div className="example-flow-list">
                  {slide.steps.map((step, stepIndex) => (
                    <div key={step.kicker}>
                      {stepIndex > 0 ? (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'center',
                            color: 'var(--color-text-secondary)',
                            marginBottom: 'var(--space-2)',
                          }}
                          aria-hidden="true"
                        >
                          <ArrowDown size={15} />
                        </div>
                      ) : null}

                      <div
                        className={`example-flow-step ${step.highlight ? 'example-flow-step--highlight' : ''
                          }`}
                      >
                        <div className="example-flow-top">
                          <span
                            className="example-flow-kicker"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                          >
                            {renderStepIcon(step.icon)}
                            {step.kicker}
                          </span>
                          <Badge tone={step.badgeTone}>{step.badgeText}</Badge>
                        </div>
                        <p className="example-flow-title">{step.title}</p>
                        <p className="example-flow-meta">{step.meta}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="example-panel-footer">
                  <span>{slide.footerLeft}</span>
                  <Link
                    to={`/services/${activeSlide.serviceSlug}`}
                    className="hero-showcase-inspect-link"
                  >
                    <span>Inspect {slide.shortLabel}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
