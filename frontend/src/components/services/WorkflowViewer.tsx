import { AlertTriangle, CheckCircle2, Cpu, GitBranch, UserCheck } from 'lucide-react';
import type { ServiceOffering, WorkflowStep } from '../../content/services';
import { spotlightHandlers } from '../../utils/usePointerGlow';
import { Badge } from '../ui/Badge';

function renderModeBadge(mode: WorkflowStep['mode']) {
  switch (mode) {
    case 'human-review':
      return (
        <Badge tone="info">
          <UserCheck size={12} aria-hidden="true" />
          Human review
        </Badge>
      );
    case 'exception':
      return (
        <Badge tone="warn">
          <AlertTriangle size={12} aria-hidden="true" />
          Exception / Escalation
        </Badge>
      );
    case 'conditional':
      return (
        <Badge tone="neutral">
          <GitBranch size={12} aria-hidden="true" />
          System-dependent
        </Badge>
      );
    case 'automated':
    default:
      return (
        <Badge tone="success">
          <Cpu size={12} aria-hidden="true" />
          Automated
        </Badge>
      );
  }
}

function PipelineWorkflow({ steps }: { steps: ReadonlyArray<WorkflowStep> }) {
  return (
    <div className="pipeline-grid" role="list" aria-label="CRM deal pipeline stages">
      {steps.map((step) => {
        const isAlert = step.mode === 'exception';
        return (
          <article
            key={step.stepNumber}
            role="listitem"
            className={`pipeline-stage-card spotlight-card ${isAlert ? 'pipeline-stage-card--alert' : ''}`}
            {...spotlightHandlers}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span className="eyebrow">Stage {step.stepNumber}</span>
                {renderModeBadge(step.mode)}
              </div>
              <h3 style={{ fontSize: 'var(--font-size-md)', margin: '0 0 6px' }}>{step.title}</h3>
              <p
                style={{
                  margin: 0,
                  fontSize: 'var(--font-size-xs)',
                  lineHeight: 1.55,
                  color: 'var(--color-text-secondary)',
                }}
              >
                {step.description}
              </p>
            </div>

            <div
              style={{
                paddingTop: 10,
                borderTop: '1px solid var(--color-border-default)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: 'var(--font-size-xs)',
              }}
            >
              <div>
                <strong style={{ color: 'var(--color-text-primary)' }}>Owner:</strong>{' '}
                <span style={{ color: 'var(--color-text-secondary)' }}>{step.owner}</span>
              </div>
              <div>
                <strong style={{ color: 'var(--color-text-primary)' }}>Moves:</strong>{' '}
                <span style={{ color: 'var(--color-text-secondary)' }}>{step.dataMoved}</span>
              </div>
              <div>
                <strong style={{ color: 'var(--color-text-primary)' }}>Outcome:</strong>{' '}
                <span style={{ color: 'var(--color-text-secondary)' }}>{step.outcome}</span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function ApprovalLedgerWorkflow({ steps }: { steps: ReadonlyArray<WorkflowStep> }) {
  return (
    <div className="ledger-table-wrap" role="list" aria-label="ERP cross-department approval workflow">
      <div className="ledger-header-row" aria-hidden="true">
        <span>Stage</span>
        <span>Department / Owner</span>
        <span>Handoff Record</span>
        <span>What Happens</span>
        <span>Result</span>
      </div>

      {steps.map((step) => (
        <article key={step.stepNumber} role="listitem" className="ledger-row">
          <div>
            <span className="ledger-cell-label">Stage</span>
            <span className="step-number-pill" style={{ marginBottom: 0 }}>
              {step.stepNumber}
            </span>
          </div>

          <div>
            <span className="ledger-cell-label">Department / Owner</span>
            <div style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)' }}>{step.title}</div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
              {step.owner}
            </div>
            <div style={{ marginTop: 6 }}>{renderModeBadge(step.mode)}</div>
          </div>

          <div>
            <span className="ledger-cell-label">Handoff Record</span>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-primary)', lineHeight: 1.5 }}>
              {step.dataMoved}
            </div>
          </div>

          <div>
            <span className="ledger-cell-label">What Happens</span>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', lineHeight: 1.55 }}>
              {step.description}
            </div>
          </div>

          <div>
            <span className="ledger-cell-label">Result</span>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 6,
                fontSize: 'var(--font-size-xs)',
                fontWeight: 600,
                color: 'var(--color-text-primary)',
                lineHeight: 1.45,
              }}
            >
              <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>{step.outcome}</span>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function StepCardsWorkflow({ steps }: { steps: ReadonlyArray<WorkflowStep> }) {
  return (
    <div
      className={`workflow-steps-grid ${steps.length >= 4 ? 'workflow-steps-grid--2' : ''}`}
      role="list"
    >
      {steps.map((step) => {
        const isException = step.mode === 'exception';
        return (
          <article
            key={step.stepNumber}
            role="listitem"
            className={`workflow-step-card spotlight-card ${isException ? 'workflow-step-card--exception' : ''}`}
            {...spotlightHandlers}
          >
            <div className="workflow-step-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span className="step-number-pill" style={{ marginBottom: 0 }}>
                  {step.stepNumber}
                </span>
                <h3 style={{ fontSize: 'var(--font-size-lg)', margin: 0, overflowWrap: 'break-word', minWidth: 0 }}>
                  {step.title}
                </h3>
              </div>
              {renderModeBadge(step.mode)}
            </div>

            <p
              style={{
                margin: 0,
                fontSize: 'var(--font-size-sm)',
                lineHeight: 1.6,
                color: 'var(--color-text-secondary)',
              }}
            >
              {step.description}
            </p>

            <div className="workflow-meta-grid">
              <div>
                <span className="example-record-label">Who acts</span>
                <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{step.owner}</span>
              </div>
              <div>
                <span className="example-record-label">Information moved</span>
                <span style={{ color: 'var(--color-text-secondary)' }}>{step.dataMoved}</span>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span className="example-record-label">Outcome</span>
                <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{step.outcome}</span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function WorkflowViewer({ service }: { service: ServiceOffering }) {
  return (
    <section className="workflow-section" aria-labelledby="workflow-heading">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Workflow architecture</span>
          <h2 id="workflow-heading" className="heading-section">
            {service.workflowHeading}
          </h2>
          <p className="text-body">{service.workflowIntro}</p>
        </div>

        {service.workflowLayout === 'pipeline' ? (
          <PipelineWorkflow steps={service.workflowSteps} />
        ) : service.workflowLayout === 'approval-ledger' ? (
          <ApprovalLedgerWorkflow steps={service.workflowSteps} />
        ) : (
          <StepCardsWorkflow steps={service.workflowSteps} />
        )}

        <div className="workflow-callout">
          <h3 style={{ fontSize: 'var(--font-size-md)', margin: '0 0 6px' }}>
            {service.workflowCalloutTitle}
          </h3>
          <p
            style={{
              margin: 0,
              fontSize: 'var(--font-size-sm)',
              lineHeight: 1.6,
              color: 'var(--color-text-secondary)',
              maxWidth: 'var(--reading-max)',
            }}
          >
            {service.workflowCalloutBody}
          </p>
        </div>
      </div>
    </section>
  );
}
