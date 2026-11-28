import { ArrowRight } from 'lucide-react';
import type { ServiceOffering } from '../../content/services';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { spotlightHandlers } from '../../utils/usePointerGlow';
import { Badge } from '../ui/Badge';
import { Button, LinkButton } from '../ui/Button';
import { ServiceIcon } from './ServiceIcon';

interface ServiceCardProps {
  service: ServiceOffering;
  index?: number;
  wide?: boolean;
}

export function ServiceCard({ service, index, wide = false }: ServiceCardProps) {
  const { openInquiry } = useInquiry();
  const isPlatformIcon = service.iconKey === 'message' || service.iconKey === 'linkedin';

  return (
    <article
      className={`service-card spotlight-card ${wide ? 'service-card--wide' : ''}`}
      {...spotlightHandlers}
    >
      <div className="service-card-main">
        <div className="service-card-top">
          <div
            className={`service-icon-box ${isPlatformIcon ? 'service-icon-box--platform' : ''}`}
            aria-hidden="true"
          >
            <ServiceIcon iconKey={service.iconKey} size={20} />
          </div>
          <div className="service-card-top-right">
            {typeof index === 'number' ? (
              <span className="service-index-num" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
            ) : null}
            <Badge tone="neutral">{service.category}</Badge>
          </div>
        </div>

        <h3 className="service-card-heading">
          <button
            type="button"
            className="service-name-trigger"
            onClick={(e) =>
              openInquiry({
                service: service.slug,
                triggerElement: e.currentTarget,
              })
            }
            aria-label={`Enquire about ${service.name}`}
          >
            {service.name}
          </button>
        </h3>

        <p className="service-card-desc">{service.businessUseCase}</p>
      </div>

      <div className="service-card-actions">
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

        <LinkButton
          variant="secondary"
          size="sm"
          to={`/services/${service.slug}`}
          aria-label={`View details for ${service.name}`}
        >
          <span>View details</span>
          <ArrowRight size={15} className="btn-icon-shift" aria-hidden="true" />
        </LinkButton>
      </div>
    </article>
  );
}
