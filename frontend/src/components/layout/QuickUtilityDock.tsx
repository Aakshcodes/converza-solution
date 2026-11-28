import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, Compass, MessageSquarePlus, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { SERVICES } from '../../content/services';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { resolveServiceChoiceFromPath } from '../../features/inquiries/validation';

export function QuickUtilityDock() {
  const [visible, setVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { openInquiry, isOpen: inquiryOpen } = useInquiry();
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const nextVisible = window.scrollY > 340;
      setVisible(nextVisible);
      if (!nextVisible) {
        setMenuOpen(false);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutside = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  if (inquiryOpen) return null;

  return (
    <div
      ref={wrapRef}
      className={`quick-dock-wrap ${visible ? 'is-visible' : ''}`}
      aria-hidden={!visible}
    >
      {menuOpen ? (
        <div
          className="quick-dock-popover"
          role="region"
          aria-label="Quick navigation links"
        >
          <p className="quick-dock-popover-title">Quick Links</p>
          <div className="quick-dock-list">
            <Link to="/" className="quick-dock-item" onClick={() => setMenuOpen(false)}>
              <span>Home</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/services" className="quick-dock-item" onClick={() => setMenuOpen(false)}>
              <span>All Services Catalogue</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/login" className="quick-dock-item" onClick={() => setMenuOpen(false)}>
              <span>Client Login</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/signup" className="quick-dock-item" onClick={() => setMenuOpen(false)}>
              <span>Create Account (Sign Up)</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <p className="quick-dock-popover-title" style={{ marginTop: 'var(--space-3)' }}>
            Services
          </p>
          <div className="quick-dock-list">
            {SERVICES.map((service) => (
              <Link
                key={service.slug}
                to={`/services/${service.slug}`}
                className="quick-dock-item"
                onClick={() => setMenuOpen(false)}
              >
                <span>{service.name}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className="quick-dock-bar">
        <button
          type="button"
          className="quick-dock-btn"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close quick links' : 'Open quick links'}
          onClick={() => setMenuOpen((prev) => !prev)}
          tabIndex={visible ? 0 : -1}
        >
          {menuOpen ? <X size={15} aria-hidden="true" /> : <Compass size={15} aria-hidden="true" />}
          <span>Quick Links</span>
        </button>

        <button
          type="button"
          className="quick-dock-btn quick-dock-btn--primary"
          onClick={(e) => {
            setMenuOpen(false);
            openInquiry({
              service: resolveServiceChoiceFromPath(pathname),
              triggerElement: e.currentTarget,
            });
          }}
          tabIndex={visible ? 0 : -1}
        >
          <MessageSquarePlus size={14} aria-hidden="true" />
          <span>Enquire</span>
        </button>

        <button
          type="button"
          className="quick-dock-btn quick-dock-btn--icon"
          aria-label="Back to top"
          title="Back to top"
          onClick={() => {
            setMenuOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          tabIndex={visible ? 0 : -1}
        >
          <ArrowUp size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
