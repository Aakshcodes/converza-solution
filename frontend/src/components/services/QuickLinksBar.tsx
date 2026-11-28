import { ArrowRight, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SERVICES } from '../../content/services';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../../features/inquiries/types';
import { spotlightHandlers } from '../../utils/usePointerGlow';
import { ServiceIcon } from './ServiceIcon';

const HOME_SECTION_JUMPS = [
  { id: 'services-overview', label: 'Services Overview' },
  { id: 'workflow-showcase', label: 'Workflow Slider' },
  { id: 'how-it-works', label: 'How We Work' },
  { id: 'start-inquiry', label: 'Start Inquiry' },
] as const;

export function QuickLinksBar() {
  const { openInquiry } = useInquiry();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="quick-links-section" aria-label="Quick links and direct navigation">
      <div className="container">
        <div className="quick-links-card spotlight-card" {...spotlightHandlers}>
          <div className="quick-links-top">
            <span className="quick-links-label">
              <Compass size={15} aria-hidden="true" />
              <span>Quick Links</span>
            </span>

            <nav className="quick-links-jumps" aria-label="Jump to homepage sections">
              {HOME_SECTION_JUMPS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="quick-jump-pill"
                  onClick={() => scrollToSection(item.id)}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                className="quick-jump-pill"
                onClick={(e) =>
                  openInquiry({
                    service: HELP_ME_CHOOSE_VALUE,
                    triggerElement: e.currentTarget,
                  })
                }
              >
                Help me choose
              </button>
              <Link to="/login" className="quick-jump-pill">
                Client Login
              </Link>
            </nav>
          </div>

          <nav className="quick-links-services" aria-label="Direct service quick links">
            {SERVICES.map((service) => (
              <Link
                key={service.slug}
                to={`/services/${service.slug}`}
                className="quick-service-link"
              >
                <span className="quick-service-link-icon" aria-hidden="true">
                  <ServiceIcon iconKey={service.iconKey} size={14} />
                </span>
                <span>{service.name}</span>
                <ArrowRight
                  size={13}
                  className="quick-service-link-arrow"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
