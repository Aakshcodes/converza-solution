import { ArrowLeft } from 'lucide-react';
import { Button, LinkButton } from '../components/ui/Button';
import { SERVICES } from '../content/services';
import { useInquiry } from '../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../features/inquiries/types';
import { useDocumentTitle } from '../utils/useDocumentTitle';

interface NotFoundProps {
  missingSlug?: string;
}

export function NotFound({ missingSlug }: NotFoundProps) {
  const { openInquiry } = useInquiry();
  useDocumentTitle('Page Not Found');

  return (
    <section className="section-block">
      <div className="container">
        <div
          className="surface-card"
          style={{
            padding: 'var(--space-8)',
            maxWidth: '720px',
          }}
        >
          <span className="eyebrow">Page not found</span>
          <h1 className="heading-page" style={{ marginTop: 8 }}>
            We could not find that page
          </h1>
          <p className="text-body" style={{ marginTop: 12, overflowWrap: 'anywhere' }}>
            {missingSlug
              ? `No service matches “${missingSlug}”. Choose one of our seven core services below or return to the full catalogue.`
              : 'The link you followed may have moved or is not part of this site.'}
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 'var(--space-2)',
              marginTop: 'var(--space-5)',
            }}
          >
            <LinkButton to="/services" variant="primary" size="md">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>View all services</span>
            </LinkButton>
            <LinkButton to="/" variant="secondary" size="md">
              Go to homepage
            </LinkButton>
            <Button
              variant="ghost"
              size="md"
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

          <div
            style={{
              marginTop: 'var(--space-6)',
              paddingTop: 'var(--space-5)',
              borderTop: '1px solid var(--color-border-default)',
            }}
          >
            <p
              style={{
                margin: '0 0 12px',
                fontSize: 'var(--font-size-xs)',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--color-text-secondary)',
              }}
            >
              Available services
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SERVICES.map((service) => (
                <LinkButton
                  key={service.slug}
                  to={`/services/${service.slug}`}
                  variant="secondary"
                  size="sm"
                >
                  {service.name}
                </LinkButton>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
