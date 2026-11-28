import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { ServiceCard } from '../components/services/ServiceCard';
import { Button } from '../components/ui/Button';
import { SectionHeader } from '../components/ui/SectionHeader';
import { SERVICES, type ServiceOffering } from '../content/services';
import { useInquiry } from '../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../features/inquiries/types';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { spotlightHandlers } from '../utils/usePointerGlow';
import '../components/services/services.css';

type CategoryFilter = 'All' | ServiceOffering['category'];

const CATEGORIES: ReadonlyArray<CategoryFilter> = [
  'All',
  'Messaging & Outreach',
  'Lead Operations',
  'Custom Systems',
];

export function Services() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const { openInquiry } = useInquiry();
  useDocumentTitle('Services');

  const visibleServices =
    selectedCategory === 'All'
      ? SERVICES
      : SERVICES.filter((service) => service.category === selectedCategory);

  const countForCategory = (category: CategoryFilter) =>
    category === 'All'
      ? SERVICES.length
      : SERVICES.filter((service) => service.category === category).length;

  return (
    <div className="section-block">
      <div className="container">
        <SectionHeader
          headingAs="h1"
          eyebrow="Service catalogue"
          title="Automations and custom systems built around your workflow"
          description="Click any service name or choose Enquire to start a pre-selected inquiry. Choose View details to inspect the full workflow, capabilities, and an example scenario."
        />

        <div className="filter-pills" role="group" aria-label="Filter services by category">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`filter-pill ${selectedCategory === category ? 'is-active' : ''}`}
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
            >
              <span>{category}</span>
              <span className="filter-pill-count" aria-hidden="true">
                {countForCategory(category)}
              </span>
            </button>
          ))}
        </div>

        <div className="services-grid">
          {visibleServices.map((service, index) => (
            <ServiceCard
              key={service.slug}
              service={service}
              index={SERVICES.findIndex((item) => item.slug === service.slug)}
              wide={selectedCategory === 'All' && index === visibleServices.length - 1}
            />
          ))}
        </div>

        <div className="cta-banner spotlight-card" style={{ marginTop: 'var(--space-12)' }} {...spotlightHandlers}>
          <div>
            <h2 className="heading-section">Need multiple services connected together?</h2>
            <p className="text-body">
              Many teams combine lead intake or WhatsApp routing with a Custom CRM or Custom ERP.
              Select “Help me choose” to describe your full process.
            </p>
          </div>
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
            <span>Help me choose</span>
            <ArrowRight size={17} className="btn-icon-shift" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
