import { ArrowRight, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../content/brand';
import { SERVICES } from '../../content/services';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../../features/inquiries/types';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

export function Footer() {
  const { openInquiry } = useInquiry();

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div>
            <BrandMark variant="compact" tone="inverse" showTagline />
            <p className="footer-summary">{BRAND.summary}</p>
          </div>

          <div>
            <p className="footer-col-title">Quick Links</p>
            <ul className="footer-list">
              <li>
                <Link to="/" className="footer-link">
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link to="/services" className="footer-link">
                  <span>All Services</span>
                </Link>
              </li>
              <li>
                <Link to="/#services-overview" className="footer-link">
                  <span>Services Overview</span>
                </Link>
              </li>
              <li>
                <Link to="/#workflow-showcase" className="footer-link">
                  <span>Workflow Showcase</span>
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className="footer-link">
                  <span>How We Work</span>
                </Link>
              </li>
              <li>
                <Link to="/login" className="footer-link">
                  <span>Client Login</span>
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                >
                  <span>Back to Top</span>
                  <ArrowUp size={13} aria-hidden="true" />
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p className="footer-col-title">Services</p>
            <ul className="footer-list">
              {SERVICES.map((service) => (
                <li key={service.slug}>
                  <Link to={`/services/${service.slug}`} className="footer-link">
                    <span>{service.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="footer-col-title">Start a project</p>
            <p
              style={{
                margin: '0 0 16px',
                fontSize: 'var(--font-size-sm)',
                lineHeight: 1.6,
                color: 'var(--color-text-on-dark-muted)',
              }}
            >
              Tell us which process slows your team down or choose a specific service to scope.
            </p>
            <Button
              variant="inverse"
              size="md"
              onClick={(e) =>
                openInquiry({
                  service: HELP_ME_CHOOSE_VALUE,
                  triggerElement: e.currentTarget,
                })
              }
            >
              <span>Make an inquiry</span>
              <ArrowRight size={15} className="btn-icon-shift" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {BRAND.name}. {BRAND.tagline}
          </span>
          <span>Automations, lead systems &amp; custom business software</span>
        </div>
      </div>
    </footer>
  );
}
