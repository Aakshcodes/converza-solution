import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, ShieldCheck } from 'lucide-react';
import { SERVICES } from '../../content/services';
import { useOptionalAuth } from '../../features/auth/authContextState';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../../features/inquiries/types';
import { resolveServiceChoiceFromPath } from '../../features/inquiries/validation';
import { ServiceIcon } from '../services/ServiceIcon';
import { BrandMark } from '../ui/BrandMark';
import { Button, LinkButton } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';
import { MobileNav } from './MobileNav';
import './layout.css';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { openInquiry } = useInquiry();
  const firstName = auth?.user?.fullName.trim().split(/\s+/)[0];
  const isAdmin = auth?.user?.role === 'admin';

  useEffect(() => {
    setQuickOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!quickOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setQuickOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setQuickOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [quickOpen]);

  const handleHomeJump = (sectionId: string) => {
    setQuickOpen(false);
    if (pathname === '/') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate(`/#${sectionId}`);
    }
  };

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <BrandMark variant="compact" />

          <nav ref={navRef} className="header-nav" aria-label="Primary navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `header-nav-link ${isActive ? 'is-active' : ''}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/services"
              className={({ isActive }) =>
                `header-nav-link ${isActive ? 'is-active' : ''}`
              }
            >
              Services
            </NavLink>
            <button
              type="button"
              className={`header-nav-link header-quick-btn ${quickOpen ? 'is-active' : ''}`}
              aria-expanded={quickOpen}
              aria-controls="header-quick-links-menu"
              onClick={() => setQuickOpen((prev) => !prev)}
            >
              <span>Quick Links</span>
              <ChevronDown size={14} className="header-quick-chevron" aria-hidden="true" />
            </button>

            {quickOpen ? (
              <div
                id="header-quick-links-menu"
                className="header-quick-menu"
                role="region"
                aria-label="Quick links menu"
              >
                <span className="header-quick-section-label">Jump to section</span>
                <div className="header-quick-jumps">
                  <button
                    type="button"
                    className="header-quick-jump-pill"
                    onClick={() => handleHomeJump('services-overview')}
                  >
                    Services Overview
                  </button>
                  <button
                    type="button"
                    className="header-quick-jump-pill"
                    onClick={() => handleHomeJump('workflow-showcase')}
                  >
                    Workflow Slider
                  </button>
                  <button
                    type="button"
                    className="header-quick-jump-pill"
                    onClick={() => handleHomeJump('how-it-works')}
                  >
                    How We Work
                  </button>
                  <Link
                    to="/services"
                    className="header-quick-jump-pill"
                    onClick={() => setQuickOpen(false)}
                  >
                    Full Catalogue
                  </Link>
                  <Link
                    to="/login"
                    className="header-quick-jump-pill"
                    onClick={() => setQuickOpen(false)}
                  >
                    {firstName ? `${firstName} · Portal` : 'Client Login'}
                  </Link>
                  {!firstName ? (
                    <Link
                      to="/signup"
                      className="header-quick-jump-pill"
                      onClick={() => setQuickOpen(false)}
                    >
                      Sign Up
                    </Link>
                  ) : null}
                  {isAdmin ? (
                    <Link
                      to="/admin"
                      className="header-quick-jump-pill"
                      onClick={() => setQuickOpen(false)}
                    >
                      Admin Panel
                    </Link>
                  ) : null}
                </div>

                <span className="header-quick-section-label">Core services</span>
                <div className="header-quick-services-grid">
                  {SERVICES.map((service) => {
                    const isPlatform =
                      service.iconKey === 'message' || service.iconKey === 'linkedin';
                    return (
                      <Link
                        key={service.slug}
                        to={`/services/${service.slug}`}
                        className="header-quick-service-item"
                        onClick={() => setQuickOpen(false)}
                      >
                        <span
                          className={`header-quick-service-icon ${
                            isPlatform ? 'header-quick-service-icon--platform' : ''
                          }`}
                          aria-hidden="true"
                        >
                          <ServiceIcon iconKey={service.iconKey} size={16} />
                        </span>
                        <span className="header-quick-service-meta">
                          <span className="header-quick-service-name">{service.name}</span>
                          <span className="header-quick-service-cat">{service.category}</span>
                        </span>
                        <ArrowRight size={14} className="header-quick-arrow" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>

                <div className="header-quick-footer">
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                    Not sure where to start?
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={(e) => {
                      setQuickOpen(false);
                      openInquiry({
                        service: HELP_ME_CHOOSE_VALUE,
                        triggerElement: e.currentTarget,
                      });
                    }}
                  >
                    <span>Help me choose</span>
                    <ArrowRight size={14} className="btn-icon-shift" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </nav>

          <div className="header-actions">
            <ThemeToggle />

            {isAdmin ? (
              <LinkButton to="/admin" variant="secondary" size="sm" className="header-login-cta">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Admin Panel</span>
              </LinkButton>
            ) : null}

            <LinkButton to="/login" variant="ghost" size="sm" className="header-login-cta">
              {firstName ? `${firstName} · Portal` : 'Client Login'}
            </LinkButton>

            {!firstName ? (
              <LinkButton to="/signup" variant="secondary" size="sm" className="header-signup-cta">
                Sign Up
              </LinkButton>
            ) : null}

            <Button
              variant="primary"
              size="sm"
              className="header-desktop-cta"
              onClick={(e) =>
                openInquiry({
                  service: resolveServiceChoiceFromPath(pathname),
                  triggerElement: e.currentTarget,
                })
              }
            >
              Make an inquiry
            </Button>

            <button
              ref={menuButtonRef}
              type="button"
              className="mobile-menu-trigger"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-drawer"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <MobileNav
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        returnFocusTo={menuButtonRef}
        onOpenInquiry={(triggerEl) =>
          openInquiry({
            service: resolveServiceChoiceFromPath(pathname),
            triggerElement: triggerEl ?? menuButtonRef.current,
          })
        }
      />
    </>
  );
}
