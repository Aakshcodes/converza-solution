import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { X, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { SERVICES } from '../../content/services';
import { useOptionalAuth } from '../../features/auth/authContextState';
import { acquireBodyScrollLock } from '../../utils/scrollLock';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInquiry: (triggerEl?: HTMLElement | null) => void;
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
}

export function MobileNav({
  isOpen,
  onClose,
  onOpenInquiry,
  returnFocusTo,
}: MobileNavProps) {
  const auth = useOptionalAuth();
  const firstName = auth?.user?.fullName.trim().split(/\s+/)[0];
  const isAdmin = auth?.user?.role === 'admin';
  const { pathname } = useLocation();
  const prevPathnameRef = useRef(pathname);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Close drawer automatically on route changes (including browser Back/Forward)
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (isOpen) {
        onClose();
      }
    }
  }, [pathname, isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const releaseScrollLock = acquireBodyScrollLock();

    const rafId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        window.requestAnimationFrame(() => {
          returnFocusTo.current?.focus();
        });
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      releaseScrollLock();
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, returnFocusTo]);

  if (!isOpen) return null;

  const handleCloseWithFocus = () => {
    onClose();
    window.requestAnimationFrame(() => {
      returnFocusTo.current?.focus();
    });
  };

  return (
    <div
      className="mobile-nav-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseWithFocus();
      }}
    >
      <div
        ref={panelRef}
        id="mobile-navigation-drawer"
        className="mobile-nav-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        <div>
          <div className="mobile-nav-header">
            <BrandMark variant="compact" asLink={false} />
            <button
              ref={closeButtonRef}
              type="button"
              className="mobile-nav-close"
              onClick={handleCloseWithFocus}
              aria-label="Close navigation menu"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile pages" className="mobile-nav-links" style={{ marginTop: 16 }}>
            <NavLink
              to="/"
              end
              onClick={onClose}
              className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
            >
              <span>Home</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </NavLink>
            <NavLink
              to="/services"
              end
              onClick={onClose}
              className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
            >
              <span>All Services</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </NavLink>
            <NavLink
              to="/login"
              onClick={onClose}
              className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
            >
              <span>{firstName ? `${firstName} · Client Portal` : 'Client Login / Sign Up'}</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </NavLink>
            {isAdmin ? (
              <NavLink
                to="/admin"
                onClick={onClose}
                className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>Admin Panel</span>
                </span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </NavLink>
            ) : null}

            <p className="mobile-nav-section-label">Services</p>
            {SERVICES.map((service) => (
              <NavLink
                key={service.slug}
                to={`/services/${service.slug}`}
                onClick={onClose}
                className={({ isActive }) =>
                  `mobile-nav-sublink ${isActive ? 'is-active' : ''}`
                }
              >
                {service.name}
              </NavLink>
            ))}
          </nav>
        </div>

        <div>
          <Button
            variant="primary"
            size="lg"
            style={{ width: '100%' }}
            onClick={() => {
              // Return focus to the persistent menu trigger button when the inquiry dialog closes
              const persistentTrigger = returnFocusTo.current;
              onClose();
              onOpenInquiry(persistentTrigger);
            }}
          >
            Make an inquiry
          </Button>
        </div>
      </div>
    </div>
  );
}
