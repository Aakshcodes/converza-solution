import type { ServiceOffering } from '../../content/services';
import { Badge } from '../ui/Badge';
import { ServiceIcon } from './ServiceIcon';

export function ServiceIllustration({ service }: { service: ServiceOffering }) {
  const isPlatformIcon = service.iconKey === 'message' || service.iconKey === 'linkedin';
  return (
    <div className="example-panel" aria-label={`Example illustration for ${service.name}`}>
      <div className="example-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            className={`service-icon-box ${isPlatformIcon ? 'service-icon-box--platform' : ''}`}
            style={{ width: 38, height: 38 }}
            aria-hidden="true"
          >
            <ServiceIcon iconKey={service.iconKey} size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700 }}>{service.name}</div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
              {service.example.contextLabel}
            </div>
          </div>
        </div>
        <Badge tone="info">Example</Badge>
      </div>

      <h3 style={{ fontSize: 'var(--font-size-md)', margin: '0 0 8px' }}>
        {service.example.title}
      </h3>
      <p
        style={{
          margin: 0,
          fontSize: 'var(--font-size-sm)',
          lineHeight: 1.55,
          color: 'var(--color-text-secondary)',
        }}
      >
        {service.example.summary}
      </p>

      <div className="example-record-grid">
        {service.example.records.map((item) => (
          <div key={item.label} className="example-record-item">
            <span className="example-record-label">{item.label}</span>
            <span className="example-record-value">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
