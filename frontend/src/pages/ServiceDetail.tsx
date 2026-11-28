import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ServiceIllustration } from '../components/services/ServiceIllustration';
import { ServiceIcon } from '../components/services/ServiceIcon';
import { WorkflowViewer } from '../components/services/WorkflowViewer';
import { Badge } from '../components/ui/Badge';
import { Button, LinkButton } from '../components/ui/Button';
import { Reveal } from '../components/ui/Reveal';
import { getServiceBySlug, SERVICES } from '../content/services';
import { useInquiry } from '../features/inquiries/inquiryContextState';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { spotlightHandlers } from '../utils/usePointerGlow';
import { NotFound } from './NotFound';
import '../components/services/services.css';

export function ServiceDetail() {
  const { slug } = useParams<{ slug: string }>();
  const service = getServiceBySlug(slug);
  const { openInquiry } = useInquiry();

  useDocumentTitle(service ? service.name : 'Service Not Found');

  if (!service) {
    return <NotFound missingSlug={slug} />;
  }

  const currentIndex = SERVICES.findIndex((item) => item.slug === service.slug);
  const prevService = SERVICES[(currentIndex - 1 + SERVICES.length) % SERVICES.length];
  const nextService = SERVICES[(currentIndex + 1) % SERVICES.length];

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      <div className="container breadcrumb-bar">
        <Link to="/services" className="breadcrumb-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to all services</span>
        </Link>
        <Badge tone="neutral">{service.category}</Badge>
      </div>

      {/* Quick Section Jump Links */}
      <div className="container detail-jump-bar" aria-label="Quick section links">
        <button type="button" className="quick-jump-pill" onClick={() => jumpTo('service-overview')}>
          Overview
        </button>
        <button type="button" className="quick-jump-pill" onClick={() => jumpTo('service-capabilities')}>
          Capabilities
        </button>
        <button type="button" className="quick-jump-pill" onClick={() => jumpTo('workflow-heading')}>
          Workflow
        </button>
        <button type="button" className="quick-jump-pill" onClick={() => jumpTo('service-example')}>
          Realistic Scenario
        </button>
      </div>

      {/* Overview & Business Problem */}
      <section id="service-overview" className="detail-hero">
        <div className="container detail-hero-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', minWidth: 0 }}>
            <span className="eyebrow">Service overview</span>
            <div className="detail-title-row">
              <div
                className={`service-icon-box ${
                  service.iconKey === 'message' || service.iconKey === 'linkedin'
                    ? 'service-icon-box--platform'
                    : ''
                }`}
                aria-hidden="true"
              >
                <ServiceIcon iconKey={service.iconKey} size={22} />
              </div>
              <h1 className="heading-page">{service.name}</h1>
            </div>
            <p className="text-lead">{service.overview}</p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', paddingTop: 4 }}>
              <Button
                variant="primary"
                size="lg"
                onClick={(e) =>
                  openInquiry({
                    service: service.slug,
                    triggerElement: e.currentTarget,
                  })
                }
              >
                <span>{service.ctaLabel}</span>
                <ArrowRight size={17} className="btn-icon-shift" aria-hidden="true" />
              </Button>
              <LinkButton to="/services" variant="secondary" size="lg">
                Browse all services
              </LinkButton>
            </div>
          </div>

          <aside className="problem-card spotlight-card" aria-labelledby="problem-heading" {...spotlightHandlers}>
            <span className="eyebrow">The business problem</span>
            <h2 id="problem-heading" className="heading-sub" style={{ marginTop: 8, marginBottom: 10 }}>
              Why manual workarounds break down
            </h2>
            <p className="text-body" style={{ margin: 0 }}>
              {service.businessProblem}
            </p>
          </aside>
        </div>
      </section>

      {/* Capabilities */}
      <section
        id="service-capabilities"
        className="section-block"
        style={{ paddingTop: 0 }}
        aria-labelledby="capabilities-heading"
      >
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Core capabilities</span>
            <h2 id="capabilities-heading" className="heading-section">
              What {service.name} covers
            </h2>
          </div>

          <div className="capabilities-grid">
            {service.capabilities.map((cap) => (
              <article
                key={cap.title}
                className="capability-card spotlight-card"
                {...spotlightHandlers}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-surface-subtle)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  >
                    <Check size={15} />
                  </span>
                  <h3 style={{ fontSize: 'var(--font-size-lg)', margin: 0 }}>{cap.title}</h3>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: 'var(--font-size-sm)',
                    lineHeight: 1.6,
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  {cap.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Service-specific Workflow */}
      <Reveal>
        <WorkflowViewer service={service} />
      </Reveal>

      {/* Realistic Example + Next/Previous Quick Links */}
      <Reveal>
        <section id="service-example" className="section-block" aria-labelledby="example-heading">
          <div className="container">
            <div className="section-header">
              <span className="eyebrow">Realistic scenario</span>
              <h2 id="example-heading" className="heading-section">
                How it works in practice
              </h2>
            </div>

            <ServiceIllustration service={service} />

            <div className="cta-banner spotlight-card" style={{ marginTop: 'var(--space-10)' }} {...spotlightHandlers}>
              <div>
                <h2 className="heading-section">Ready to scope {service.name}?</h2>
                <p className="text-body">
                  Share the workflow you want to improve and we will prepare a practical implementation
                  plan with {service.name} pre-selected on your inquiry.
                </p>
              </div>
              <div style={{ flexShrink: 0 }}>
                <Button
                  variant="inverse"
                  size="lg"
                  onClick={(e) =>
                    openInquiry({
                      service: service.slug,
                      triggerElement: e.currentTarget,
                    })
                  }
                >
                  <span>{service.ctaLabel}</span>
                  <ArrowRight size={17} className="btn-icon-shift" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <nav className="detail-pager-grid" aria-label="Adjacent service quick links">
              <Link
                to={`/services/${prevService.slug}`}
                className="detail-pager-card detail-pager-card--prev spotlight-card"
                {...spotlightHandlers}
              >
                <ArrowLeft size={18} aria-hidden="true" />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="example-record-label">Previous service</div>
                  <div style={{ fontWeight: 700, fontSize: 'var(--font-size-md)', marginTop: 2 }}>
                    {prevService.name}
                  </div>
                </div>
              </Link>

              <Link
                to={`/services/${nextService.slug}`}
                className="detail-pager-card detail-pager-card--next spotlight-card"
                {...spotlightHandlers}
              >
                <div style={{ minWidth: 0, flex: 1, textAlign: 'right' }}>
                  <div className="example-record-label">Next service</div>
                  <div style={{ fontWeight: 700, fontSize: 'var(--font-size-md)', marginTop: 2 }}>
                    {nextService.name}
                  </div>
                </div>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </nav>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
