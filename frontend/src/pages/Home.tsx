import { ArrowRight } from 'lucide-react';
import { CrmReviewCarousel } from '../components/services/CrmReviewCarousel';
import { HeroWorkflowPreview } from '../components/services/HeroWorkflowPreview';
import { QuickLinksBar } from '../components/services/QuickLinksBar';
import { ServiceCard } from '../components/services/ServiceCard';
import { ServiceShowcaseSlider } from '../components/services/ServiceShowcaseSlider';
import { Badge } from '../components/ui/Badge';
import { Button, LinkButton } from '../components/ui/Button';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { BRAND } from '../content/brand';
import { SERVICES } from '../content/services';
import { useInquiry } from '../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../features/inquiries/types';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { spotlightHandlers } from '../utils/usePointerGlow';
import '../components/services/services.css';

const ENGAGEMENT_STEPS = [
  {
    number: '01',
    tag: 'Discovery',
    title: 'Map the current handoffs',
    body: 'We review how inquiries, leads, approvals, or orders currently move across spreadsheets, chat threads, and existing tools—and spot where work stalls.',
  },
  {
    number: '02',
    tag: 'Architecture',
    title: 'Build around your real rules',
    body: 'We implement only the automations, integrations, or custom interfaces your team actually needs, with explicit fallback paths and clear ownership.',
  },
  {
    number: '03',
    tag: 'Handover',
    title: 'Roll out with your team',
    body: 'We verify edge cases alongside your staff, connect to supported tools in your stack, and hand over clean operational workflows.',
  },
];

export function Home() {
  const { openInquiry } = useInquiry();
  useDocumentTitle();

  return (
    <div>
      {/* Hero Section — rendered immediately without entrance delay */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <Badge tone="neutral">{BRAND.tagline}</Badge>

            <h1 className="heading-hero">
              From the first inquiry to the next follow&#8209;up, keep work moving.
            </h1>

            <p className="text-lead">{BRAND.summary}</p>

            <div className="hero-actions">
              <LinkButton to="/services" variant="primary" size="lg">
                <span>View services</span>
                <ArrowRight size={18} className="btn-icon-shift" aria-hidden="true" />
              </LinkButton>
              <Button
                variant="secondary"
                size="lg"
                onClick={(e) =>
                  openInquiry({
                    service: HELP_ME_CHOOSE_VALUE,
                    triggerElement: e.currentTarget,
                  })
                }
              >
                Make an inquiry
              </Button>
            </div>

            <div className="hero-trust-row" aria-label="Operating principles">
              <span className="hero-trust-item">
                <span className="hero-trust-dot" aria-hidden="true" />
                Human fallback built in
              </span>
              <span className="hero-trust-item">
                <span className="hero-trust-dot" aria-hidden="true" />
                Scoped before build
              </span>
              <span className="hero-trust-item">
                <span className="hero-trust-dot" aria-hidden="true" />
                Fits your existing stack
              </span>
            </div>
          </div>

          <HeroWorkflowPreview />
        </div>
      </section>

      {/* Quick Links Strip */}
      <QuickLinksBar />

      {/* Services Overview */}
      <Reveal>
        <section
          id="services-overview"
          className="section-block"
          aria-labelledby="home-services-heading"
        >
          <div className="container">
            <div className="services-section-head">
              <div className="section-header">
                <span className="eyebrow">Services overview</span>
                <h2 id="home-services-heading" className="heading-section">
                  Seven focused ways we remove operational bottlenecks
                </h2>
                <p className="text-body">
                  Select any service to request a scoped conversation, or read its workflow before
                  reaching out.
                </p>
              </div>

              <LinkButton to="/services" variant="secondary" size="sm">
                <span>Explore full catalogue</span>
                <ArrowRight size={15} className="btn-icon-shift" aria-hidden="true" />
              </LinkButton>
            </div>

            <div className="services-grid">
              {SERVICES.map((service, index) => (
                <ServiceCard
                  key={service.slug}
                  service={service}
                  index={index}
                  wide={index === SERVICES.length - 1}
                />
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      {/* Interactive Solutions & Workflow Showcase Slider */}
      <Reveal>
        <ServiceShowcaseSlider />
      </Reveal>

      {/* How an Engagement Works */}
      <Reveal>
        <section
          id="how-it-works"
          className="section-block"
          aria-labelledby="engagement-heading"
        >
          <div className="container">
            <SectionHeader
              eyebrow="How an engagement works"
              title="Clear scoping before a single workflow goes live"
              description="Every engagement starts with your team’s existing process and ends with software and automations people can run reliably every day."
            />

            <div className="engagement-grid">
              {ENGAGEMENT_STEPS.map((step) => (
                <article
                  key={step.number}
                  className="engagement-card spotlight-card"
                  {...spotlightHandlers}
                >
                  <div>
                    <div className="engagement-card-top">
                      <div className="step-number-pill">{step.number}</div>
                      <span className="engagement-card-tag">{step.tag}</span>
                    </div>
                    <h3 className="heading-sub" style={{ marginBottom: 'var(--space-2)' }}>
                      {step.title}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 'var(--font-size-sm)',
                        lineHeight: 1.6,
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {step.body}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      {/* CRM Customer Reviews Carousel (hidden in production until approved reviews exist) */}
      <CrmReviewCarousel />

      {/* Final Inquiry CTA */}
      <Reveal>
        <section id="start-inquiry" className="section-block" aria-label="Start an inquiry">
          <div className="container">
            <div className="cta-banner spotlight-card" {...spotlightHandlers}>
              <div>
                <h2 className="heading-section">Not sure which workflow to tackle first?</h2>
                <p className="text-body">
                  Tell us where leads go quiet, approvals wait in inboxes, or teams re-enter data by
                  hand. We will help scope the simplest practical starting point.
                </p>
              </div>
              <div style={{ flexShrink: 0 }}>
                <Button
                  variant="inverse"
                  size="lg"
                  onClick={(e) =>
                    openInquiry({
                      service: HELP_ME_CHOOSE_VALUE,
                      triggerElement: e.currentTarget,
                    })
                  }
                >
                  <span>Make an inquiry</span>
                  <ArrowRight size={17} className="btn-icon-shift" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
