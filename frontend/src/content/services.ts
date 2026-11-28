export type ServiceSlug =
  | 'whatsapp-automation'
  | 'linkedin-automation'
  | 'find-your-leads'
  | 'custom-application-development'
  | 'custom-software-development'
  | 'custom-crm'
  | 'custom-erp';

export type WorkflowLayoutVariant =
  | 'routing-flow'
  | 'human-review'
  | 'qualification-funnel'
  | 'role-journey'
  | 'system-orchestration'
  | 'pipeline'
  | 'approval-ledger';

export interface WorkflowStep {
  readonly stepNumber: string;
  readonly title: string;
  readonly owner: string;
  readonly dataMoved: string;
  readonly description: string;
  readonly outcome: string;
  readonly mode?: 'automated' | 'human-review' | 'exception' | 'conditional';
}

export interface ServiceCapability {
  readonly title: string;
  readonly detail: string;
}

export interface ServiceExample {
  readonly contextLabel: string;
  readonly title: string;
  readonly summary: string;
  readonly records: ReadonlyArray<{
    readonly label: string;
    readonly value: string;
  }>;
}

export interface ServiceOffering {
  readonly slug: ServiceSlug;
  readonly name: string;
  readonly category: 'Messaging & Outreach' | 'Lead Operations' | 'Custom Systems';
  readonly iconKey:
    | 'message'
    | 'linkedin'
    | 'target'
    | 'smartphone'
    | 'workflow'
    | 'kanban'
    | 'layers';
  readonly businessUseCase: string;
  readonly overview: string;
  readonly businessProblem: string;
  readonly capabilities: ReadonlyArray<ServiceCapability>;
  readonly workflowLayout: WorkflowLayoutVariant;
  readonly workflowHeading: string;
  readonly workflowIntro: string;
  readonly workflowSteps: ReadonlyArray<WorkflowStep>;
  readonly workflowCalloutTitle: string;
  readonly workflowCalloutBody: string;
  readonly example: ServiceExample;
  readonly ctaLabel: string;
}

export const SERVICES: ReadonlyArray<ServiceOffering> = [
  {
    slug: 'whatsapp-automation',
    name: 'WhatsApp Automation',
    category: 'Messaging & Outreach',
    iconKey: 'message',
    businessUseCase:
      'Acknowledge opted-in WhatsApp inquiries immediately, capture key details, and route conversations to the right team member with full context.',
    overview:
      'WhatsApp Automation turns unorganized chat threads into a structured intake channel. Opted-in prospects and customers receive a clear acknowledgement, answer only the questions needed to route their request, and reach the right owner without manual copy-pasting.',
    businessProblem:
      'When customer messages land on a shared phone or individual reps’ devices, inquiries wait for hours, context gets lost between shifts, and managers cannot tell which threads still need a reply.',
    capabilities: [
      {
        title: 'Opted-in inquiry intake',
        detail:
          'Starts structured reply flows only for contacts who have initiated a conversation or opted in through an approved entry point.',
      },
      {
        title: 'Structured detail capture',
        detail:
          'Collects service interest, region, or order reference in short guided prompts before handing the thread to a person.',
      },
      {
        title: 'Rule-based team routing',
        detail:
          'Assigns conversations to sales, support, or regional queues based on the topic selected and team availability.',
      },
      {
        title: 'Graceful human fallback',
        detail:
          'Detects free-form or out-of-scope questions and transfers the full conversation history to a team member rather than looping.',
      },
    ],
    workflowLayout: 'routing-flow',
    workflowHeading: 'How a WhatsApp inquiry moves to the right owner',
    workflowIntro:
      'A guided messaging flow handles initial acknowledgement and intake, then passes clean context to your team.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'Opted-in message arrives',
        owner: 'Inbound Channel',
        dataMoved: 'Sender phone, message text, entry source',
        description:
          'A prospect or existing client sends a WhatsApp message from a website button, QR code, or opted-in campaign.',
        outcome: 'Conversation opens with timestamp and source tag.',
        mode: 'automated',
      },
      {
        stepNumber: '02',
        title: 'Prompt acknowledgement',
        owner: 'Messaging Flow',
        dataMoved: 'Greeting + 2–3 quick intent options',
        description:
          'An immediate acknowledgement confirms receipt and asks what the contact needs (for example: quote request, order status, or support).',
        outcome: 'Contact knows their message was received and selects a path.',
        mode: 'automated',
      },
      {
        stepNumber: '03',
        title: 'Routing decision',
        owner: 'Routing Rules',
        dataMoved: 'Topic, region, account match',
        description:
          'Based on the reply or existing contact record, the workflow determines which queue or specialist should handle the conversation.',
        outcome: 'Target team queue and priority level are set.',
        mode: 'automated',
      },
      {
        stepNumber: '04',
        title: 'Team member handoff',
        owner: 'Assigned Rep / Agent',
        dataMoved: 'Thread transcript + summary card',
        description:
          'The assigned person receives the conversation inside a shared inbox or CRM record and continues the reply directly.',
        outcome: 'Human takes over with full context and zero re-asking.',
        mode: 'human-review',
      },
      {
        stepNumber: '05',
        title: 'Unmatched question escalation',
        owner: 'Fallback Queue',
        dataMoved: 'Unrecognized message + fallback flag',
        description:
          'If the customer asks a nuanced or unexpected question outside the guided options, automation pauses and notifies a team member immediately.',
        outcome: 'Customer receives a human reply instead of a repetitive bot loop.',
        mode: 'exception',
      },
    ],
    workflowCalloutTitle: 'What happens when automation cannot answer?',
    workflowCalloutBody:
      'Automated prompts stop immediately when a message falls outside defined options. The thread is flagged for human takeover with the customer’s exact message attached, and a clear holding note lets the customer know a team member is reviewing it.',
    example: {
      contextLabel: 'Example · Inbound Service Request',
      title: 'Example: Regional equipment distributor routing incoming chats',
      summary:
        'An opted-in buyer messages on WhatsApp asking about spare parts availability and bulk pricing. The flow confirms their region, sees a multi-item quote request it should not estimate automatically, and assigns the thread to the regional sales desk.',
      records: [
        { label: 'Trigger', value: 'Opted-in WhatsApp message received' },
        { label: 'Captured fields', value: 'Company: Harbormill Packaging · Region: West' },
        { label: 'Fallback triggered', value: 'Custom pricing question routed to human desk' },
        { label: 'Assigned next step', value: 'R. Mehta notified · Quote reply due today' },
      ],
    },
    ctaLabel: 'Enquire about WhatsApp Automation',
  },
  {
    slug: 'linkedin-automation',
    name: 'LinkedIn Automation',
    category: 'Messaging & Outreach',
    iconKey: 'linkedin',
    businessUseCase:
      'Organize target prospects, prepare outreach drafts for human approval, and keep follow-up tracking synced with your sales workflow.',
    overview:
      'LinkedIn Automation brings structure to B2B outreach without removing human judgment. Your team organizes prospect lists, generates draft messages from approved templates, reviews and edits messages before sending, and logs follow-ups cleanly.',
    businessProblem:
      'Sales teams often track LinkedIn conversations across browser tabs and personal spreadsheets, leading to inconsistent messaging, forgotten follow-ups, and duplicate outreach to the same account.',
    capabilities: [
      {
        title: 'Prospect list organization',
        detail:
          'Groups target accounts and decision-makers by campaign, role, and owner so reps never contact the same prospect twice.',
      },
      {
        title: 'Draft preparation with human review',
        detail:
          'Prepares personalized message drafts using role and company context while requiring a team member to review and approve before outreach goes out.',
      },
      {
        title: 'Follow-up reminders & status tracking',
        detail:
          'Schedules internal follow-up tasks and updates prospect status when a reply or meeting request arrives.',
      },
      {
        title: 'Conditional connector architecture',
        detail:
          'Connects to CRM records, spreadsheets, and messaging workflows based on the permissions and integrations supported by your team’s LinkedIn setup.',
      },
    ],
    workflowLayout: 'human-review',
    workflowHeading: 'Human-reviewed outreach and automated internal tracking',
    workflowIntro:
      'Internal list prep and task logging run automatically, while message review and relationship decisions stay with your team.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'Organize prospect list',
        owner: 'Internal Sync (Automated)',
        dataMoved: 'Contact name, role, company, owner assignment',
        description:
          'Approved prospect lists are deduplicated against existing CRM contacts and grouped by campaign owner.',
        outcome: 'Clean, conflict-free outreach queue per rep.',
        mode: 'automated',
      },
      {
        stepNumber: '02',
        title: 'Prepare outreach drafts',
        owner: 'Draft Generator (Automated)',
        dataMoved: 'Message template + company/role variables',
        description:
          'Initial connection notes and follow-up drafts are assembled internally from your team’s approved messaging playbook.',
        outcome: 'Drafts ready in a review queue—nothing sent automatically without review.',
        mode: 'automated',
      },
      {
        stepNumber: '03',
        title: 'Human review & approval',
        owner: 'Account Owner (Human Gate)',
        dataMoved: 'Approved or edited message copy',
        description:
          'A team member reviews each draft, tailors context if needed, and approves sending within safe team-defined pacing.',
        outcome: 'Relevant, accurate outreach approved by a real person.',
        mode: 'human-review',
      },
      {
        stepNumber: '04',
        title: 'Conditional platform sync',
        owner: 'Supported Connector',
        dataMoved: 'Outreach status, reply flag, timestamps',
        description:
          'Depending on your account setup and permitted integration methods, activity status is recorded back into your workspace or logged with one click.',
        outcome: 'Consistent outreach history without platform-access guesswork.',
        mode: 'conditional',
      },
      {
        stepNumber: '05',
        title: 'Follow-up & pipeline handoff',
        owner: 'Sales Team + CRM',
        dataMoved: 'Follow-up due date or qualified deal record',
        description:
          'Non-replies surface scheduled follow-up reminders for review; positive replies create or update an active CRM opportunity.',
        outcome: 'Interested prospects move directly into your sales pipeline.',
        mode: 'human-review',
      },
    ],
    workflowCalloutTitle: 'Human review vs. automated tasks & platform boundaries',
    workflowCalloutBody:
      'We separate internal automation (deduplicating lists, assembling drafts, creating follow-up tasks, updating CRM stages) from human-controlled decisions (approving message wording and handling replies). Any direct LinkedIn actions or sync steps are implemented conditionally according to the platform’s rules and the connectors available to your organization.',
    example: {
      contextLabel: 'Example · Outbound Campaign Coordination',
      title: 'Example: B2B advisory team coordinating weekly partner outreach',
      summary:
        'A three-person business development team prepares weekly outreach to operations directors. Automated checks remove existing clients, draft personalized notes for review each Monday morning, and log follow-up tasks into the shared pipeline.',
      records: [
        { label: 'Automated step', value: '42 prospects checked against active CRM accounts' },
        { label: 'Human gate', value: 'Rep reviews and edits 15 connection drafts' },
        { label: 'Integration mode', value: 'Status synced via approved CRM activity log' },
        { label: 'Outcome', value: 'Positive reply promoted to Discovery stage' },
      ],
    },
    ctaLabel: 'Enquire about LinkedIn Automation',
  },
  {
    slug: 'find-your-leads',
    name: 'Find Your Leads',
    category: 'Lead Operations',
    iconKey: 'target',
    businessUseCase:
      'Define your ideal customer profile, pull from permitted sources, filter and deduplicate records, and deliver a prioritized list ready for sales.',
    overview:
      'Find Your Leads replaces ad-hoc list buying with a repeatable prospecting pipeline. You define who you serve, select permitted data sources, apply clear qualification rules, strip duplicates, and hand your sales team accounts ranked by fit.',
    businessProblem:
      'Sales reps waste hours sifting through stale spreadsheets, bouncing emails, and companies outside your target size or geography—or worse, pitching accounts your team already spoke with last month.',
    capabilities: [
      {
        title: 'Ideal customer profile rules',
        detail:
          'Encodes industry, company size, geography, and target buyer titles into explicit qualification criteria.',
      },
      {
        title: 'Permitted source aggregation',
        detail:
          'Combines client-approved directories, licensed B2B data providers, and inbound records into one normalized schema.',
      },
      {
        title: 'Deduplication & hygiene checks',
        detail:
          'Matches domains and contacts against your existing CRM or suppression lists before a record reaches sales.',
      },
      {
        title: 'Priority scoring for outreach',
        detail:
          'Ranks qualified accounts by fit and contact readiness so reps start every week with the highest-relevance prospects.',
      },
    ],
    workflowLayout: 'qualification-funnel',
    workflowHeading: 'From ICP criteria to a sales-ready lead list',
    workflowIntro:
      'Each stage narrows raw source records into clean, deduplicated, high-fit accounts with clear reasons to contact them.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'Define Ideal Customer Profile',
        owner: 'Client Sales Lead + Converza',
        dataMoved: 'Industries, headcount range, regions, buyer roles',
        description:
          'Document the exact firmographic traits and decision-maker titles that represent a realistic buyer for your offer.',
        outcome: 'Written, testable qualification rules.',
        mode: 'human-review',
      },
      {
        stepNumber: '02',
        title: 'Select permitted data sources',
        owner: 'Data Intake Pipeline',
        dataMoved: 'Company domains, public business listings, licensed feeds',
        description:
          'Collect candidate records strictly from sources your business is authorized to use and your compliance guidelines permit.',
        outcome: 'Structured raw candidate pool with source attribution.',
        mode: 'conditional',
      },
      {
        stepNumber: '03',
        title: 'Qualify & enrich records',
        owner: 'Qualification Engine',
        dataMoved: 'Role match, industry tag, verified work channels',
        description:
          'Filter out mismatched company sizes or irrelevant departments and confirm workable contact routes.',
        outcome: 'Only records meeting ICP thresholds move forward.',
        mode: 'automated',
      },
      {
        stepNumber: '04',
        title: 'Deduplicate against CRM',
        owner: 'Hygiene Check',
        dataMoved: 'Domain match, existing client & do-not-contact flags',
        description:
          'Cross-check candidates against active customers, open deals, and internal exclusion lists to avoid overlap.',
        outcome: 'Zero duplicate records or awkward outreach to current clients.',
        mode: 'automated',
      },
      {
        stepNumber: '05',
        title: 'Prioritize & deliver to sales',
        owner: 'Sales Team',
        dataMoved: 'Ranked list + fit rationale per account',
        description:
          'Deliver a prioritized prospect list directly into your CRM or workspace with the exact reason each lead qualified.',
        outcome: 'Reps spend time speaking with qualified buyers, not cleaning CSVs.',
        mode: 'human-review',
      },
    ],
    workflowCalloutTitle: 'What makes a lead worth contacting?',
    workflowCalloutBody:
      'A record is only marked ready for outreach when it meets three practical tests: confirmed ICP fit (industry, size, and region), an identifiable decision-maker role with a usable work contact channel, and clean status against your existing CRM and suppression lists.',
    example: {
      contextLabel: 'Example · Quarterly Prospecting Pipeline',
      title: 'Example: Commercial packaging supplier building a regional buyer list',
      summary:
        'The client targets food & beverage manufacturers with 50–250 staff in two states. Candidate companies are pulled from permitted trade directories, matched to Procurement Leads, deduplicated against active accounts, and queued for sales.',
      records: [
        { label: 'ICP filter', value: 'Food manufacturing · 50–250 staff · Procurement / Ops' },
        { label: 'Duplicates removed', value: 'Matched & excluded existing active buyers' },
        { label: 'Fit rationale', value: 'Multi-site facility + verified operations contact' },
        { label: 'Delivery target', value: 'Assigned by territory in sales queue' },
      ],
    },
    ctaLabel: 'Enquire about Find Your Leads',
  },
  {
    slug: 'custom-application-development',
    name: 'Custom Application Development',
    category: 'Custom Systems',
    iconKey: 'smartphone',
    businessUseCase:
      'Build a purpose-built web or mobile application tailored to one high-friction user journey, such as field intake and supervisor review.',
    overview:
      'Custom Application Development gives a specific team or customer group an interface built solely around the job they need to complete. Instead of forcing field staff or clients into complex back-office software, every screen guides the exact task.',
    businessProblem:
      'Generic tools fail in specialized operational journeys: field staff resort to messaging photos on chat apps, clients email incomplete PDFs, and supervisors spend hours piecing together what was submitted.',
    capabilities: [
      {
        title: 'Role-focused interfaces',
        detail:
          'Separate, streamlined views for submitters (such as field agents or clients) and reviewers (such as supervisors or dispatchers).',
      },
      {
        title: 'Structured capture & validation',
        detail:
          'Captures required fields, checklists, timestamps, and attachments cleanly on desktop or mobile browsers.',
      },
      {
        title: 'Status tracking & audit trail',
        detail:
          'Records who submitted, reviewed, approved, or returned every item with clear timestamps.',
      },
      {
        title: 'Connected notifications',
        detail:
          'Sends targeted updates to existing email, messaging, or internal systems when an item needs attention.',
      },
    ],
    workflowLayout: 'role-journey',
    workflowHeading: 'Purpose-built journey: field capture to supervisor sign-off',
    workflowIntro:
      'Each participant sees only the controls relevant to their step, preventing missing details and back-and-forth calls.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'Field agent opens mobile view',
        owner: 'Field Agent',
        dataMoved: 'Site ID, customer account, job type',
        description:
          'At the client site, the field agent selects the assigned job and opens a clean mobile intake form.',
        outcome: 'Job context pre-filled so the agent starts immediately.',
        mode: 'human-review',
      },
      {
        stepNumber: '02',
        title: 'Capture request & evidence',
        owner: 'Field Agent',
        dataMoved: 'Checklist items, photos, parts needed, notes',
        description:
          'Required inspection items and photos are validated on the spot before the service request can be submitted.',
        outcome: 'Complete, legible request with no missing serial numbers.',
        mode: 'automated',
      },
      {
        stepNumber: '03',
        title: 'Supervisor review queue',
        owner: 'Operations Supervisor',
        dataMoved: 'Pending request + technician notes + history',
        description:
          'The supervisor opens the review console, inspects the submission, and approves parts, quotes, or follow-up work.',
        outcome: 'Clear approve, revise, or dispatch decision logged.',
        mode: 'human-review',
      },
      {
        stepNumber: '04',
        title: 'Dispatch & status sync',
        owner: 'App Backend + Existing Systems',
        dataMoved: 'Approved work order + status notification',
        description:
          'Once approved, the ticket updates the field agent’s status view and pushes the approved details to billing or scheduling.',
        outcome: 'Client work moves forward without re-keying paper forms.',
        mode: 'automated',
      },
    ],
    workflowCalloutTitle: 'Designed around one complete user journey',
    workflowCalloutBody:
      'Rather than rebuilding your entire back office, a custom application targets a single workflow where off-the-shelf forms fall short—giving field teams, partners, or customers a fast, dependable experience on any screen.',
    example: {
      contextLabel: 'Example · Field Service Intake App',
      title: 'Example: HVAC maintenance team capturing on-site service requests',
      summary:
        'Technicians log equipment condition and replacement part requests directly on mobile while on site. Their supervisor reviews the photos and parts list from the office and approves dispatch in one click.',
      records: [
        { label: 'Submitter role', value: 'Field Technician (mobile intake form)' },
        { label: 'Captured payload', value: 'Unit serial, inspection checklist, 2 site photos' },
        { label: 'Reviewer role', value: 'Service Supervisor (desktop approval queue)' },
        { label: 'Outcome', value: 'Work order approved and handed to scheduling' },
      ],
    },
    ctaLabel: 'Enquire about Custom Application Development',
  },
  {
    slug: 'custom-software-development',
    name: 'Custom Software Development',
    category: 'Custom Systems',
    iconKey: 'workflow',
    businessUseCase:
      'Connect multi-team processes—from order intake through approval to fulfilment—with clear ownership and structured exception handling.',
    overview:
      'Custom Software Development addresses business processes that span multiple departments and disconnected systems. We design reliable backend workflows, integration services, and operational consoles so work passes cleanly from intake to completion.',
    businessProblem:
      'Critical processes often live in brittle spreadsheets and manual email handoffs between sales, compliance, warehouse, and finance—breaking down whenever an order has an exception.',
    capabilities: [
      {
        title: 'Cross-system orchestration',
        detail:
          'Moves validated orders, documents, and status updates between web portals, internal databases, and third-party APIs.',
      },
      {
        title: 'Approval & rule engines',
        detail:
          'Applies pricing rules, credit limits, or compliance checks automatically and routes edge cases to the right approver.',
      },
      {
        title: 'Explicit exception handling',
        detail:
          'Pauses incomplete or mismatched items in an exception queue with clear owners instead of silently failing.',
      },
      {
        title: 'Full operational auditability',
        detail:
          'Tracks every state transition, actor, and integration payload so teams can diagnose bottlenecks quickly.',
      },
    ],
    workflowLayout: 'system-orchestration',
    workflowHeading: 'Cross-team orchestration from intake to fulfilment',
    workflowIntro:
      'Every order follows deterministic validation and approval rules, with an explicit path whenever an exception occurs.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'Order intake & normalization',
        owner: 'Sales / Order Desk',
        dataMoved: 'Customer ID, line items, delivery terms',
        description:
          'Orders arrive from a web form, partner portal, or sales team and are normalized into a single structured record.',
        outcome: 'Consistent order payload created with unique tracking ID.',
        mode: 'automated',
      },
      {
        stepNumber: '02',
        title: 'Automated rules & stock check',
        owner: 'Validation Service',
        dataMoved: 'Credit terms, SKU availability, margin rules',
        description:
          'System checks inventory availability, pricing rules, and required attachments before allowing fulfilment.',
        outcome: 'Standard orders pass immediately; anomalies trigger Step 03.',
        mode: 'automated',
      },
      {
        stepNumber: '03',
        title: 'Exception & approval routing',
        owner: 'Operations / Finance Lead',
        dataMoved: 'Flagged variance + approval decision',
        description:
          'If stock is short or custom terms apply, the order enters a dedicated exception queue assigned to the responsible lead.',
        outcome: 'Clear human decision resolves the block with an audit note.',
        mode: 'exception',
      },
      {
        stepNumber: '04',
        title: 'Fulfilment handoff',
        owner: 'Warehouse / Delivery Team',
        dataMoved: 'Approved pick list + shipping instructions',
        description:
          'Approved orders dispatch to fulfilment queues or warehouse systems with packing instructions and priority dates.',
        outcome: 'Warehouse executes against verified, conflict-free orders.',
        mode: 'automated',
      },
      {
        stepNumber: '05',
        title: 'Completion & billing sync',
        owner: 'Finance / Customer Notice',
        dataMoved: 'Dispatch confirmation + invoice trigger',
        description:
          'Once fulfilment completes, confirmation flows back to the customer portal and billing system automatically.',
        outcome: 'End-to-end cycle closes with zero manual reconciliation.',
        mode: 'automated',
      },
    ],
    workflowCalloutTitle: 'Built for exceptions, not just the happy path',
    workflowCalloutBody:
      'Real operations hit edge cases—partial stock, custom discounts, or missing tax documents. Our systems make exception ownership explicit so abnormal orders are flagged, resolved by the right manager, and resumed cleanly.',
    example: {
      contextLabel: 'Example · Multi-Team Order Orchestration',
      title: 'Example: Wholesale distributor automating order approval to dispatch',
      summary:
        'Standard dealer orders validate stock and credit automatically and go straight to warehouse packing. Orders requesting non-standard payment terms pause for Finance Lead approval before dispatch.',
      records: [
        { label: 'Intake source', value: 'Dealer portal order #ORD-4821' },
        { label: 'Exception flag', value: 'Net-45 payment override requires Finance review' },
        { label: 'Owner assigned', value: 'Finance Lead approves in exception queue' },
        { label: 'Fulfilment result', value: 'Released to warehouse pick queue + invoice queued' },
      ],
    },
    ctaLabel: 'Enquire about Custom Software Development',
  },
  {
    slug: 'custom-crm',
    name: 'Custom CRM',
    category: 'Custom Systems',
    iconKey: 'kanban',
    businessUseCase:
      'Manage leads from first touch through deal stages, assign clear owners, automate follow-up tasks, and surface stalled opportunities early.',
    overview:
      'Custom CRM gives your sales team a pipeline designed strictly around how you win business. Leads enter cleanly from your channels, receive an owner, progress through meaningful deal stages, and trigger timely follow-up tasks—while giving managers clear visibility into stalled deals.',
    businessProblem:
      'Off-the-shelf CRMs bury reps in fields they do not use and force unnatural deal stages, causing teams to skip updates until managers discover quiet, stalled deals weeks too late.',
    capabilities: [
      {
        title: 'Structured lead intake & assignment',
        detail:
          'Captures inquiries from web forms, messaging, and outbound lists, then assigns an owner by territory, capacity, or service line.',
      },
      {
        title: 'Bespoke deal stages & exit checks',
        detail:
          'Mirrors your real sales milestones and ensures key details (scope, decision-maker, next date) are present before advancing.',
      },
      {
        title: 'Automatic follow-up task generation',
        detail:
          'Creates dated next actions whenever a lead enters a stage or a proposal goes out, keeping accountability clear.',
      },
      {
        title: 'Stalled opportunity visibility',
        detail:
          'Flags deals that exceed expected days in stage or have no scheduled next action so sales managers can intervene early.',
      },
    ],
    workflowLayout: 'pipeline',
    workflowHeading: 'Example CRM pipeline and stage progression',
    workflowIntro:
      'Each column represents a clear commercial milestone with an assigned owner, a required next action, and automatic stalled-deal detection.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'New Lead',
        owner: 'Auto-Intake → Assigned Rep',
        dataMoved: 'Contact details, inquiry channel, service interest',
        description:
          'An inquiry enters from WhatsApp, web form, or referral and is automatically assigned to an available account owner.',
        outcome: 'Owner notified; initial qualification task created.',
        mode: 'automated',
      },
      {
        stepNumber: '02',
        title: 'Qualified',
        owner: 'Account Owner',
        dataMoved: 'Confirmed need, budget range, timeline',
        description:
          'The rep confirms scope fit and records key decision-makers before moving the deal into active scoping.',
        outcome: 'Opportunity enters active forecasting with clear scope.',
        mode: 'human-review',
      },
      {
        stepNumber: '03',
        title: 'Proposal Sent',
        owner: 'Account Owner',
        dataMoved: 'Proposal document, quoted scope, target close date',
        description:
          'When a proposal is shared, the CRM automatically schedules a follow-up task for 48 hours later.',
        outcome: 'No proposal sits unfollowed in an inbox.',
        mode: 'automated',
      },
      {
        stepNumber: '04',
        title: 'Follow-up Active',
        owner: 'Account Owner',
        dataMoved: 'Call notes, revised scope, scheduled review date',
        description:
          'Reps log outcomes in seconds and keep a dated next action attached to every active opportunity.',
        outcome: 'Clear momentum toward close or documented loss reason.',
        mode: 'human-review',
      },
      {
        stepNumber: '05',
        title: 'Stalled Alert',
        owner: 'Sales Manager Review',
        dataMoved: 'Days inactive, missing next task, escalation flag',
        description:
          'If an active deal exceeds the stage time threshold with no logged touchpoint or next task, managers see a stalled-deal alert.',
        outcome: 'Managers spot quiet deals early and coach or reassign promptly.',
        mode: 'exception',
      },
    ],
    workflowCalloutTitle: 'How managers spot stalled opportunities',
    workflowCalloutBody:
      'Instead of reading through dozens of spreadsheets, managers get an exception view showing any open deal that has crossed its stage age limit (for example, 5+ days in Proposal Sent with no reply) or lacks a scheduled next follow-up task.',
    example: {
      contextLabel: 'Example · Sample Lead Record in Pipeline',
      title: 'Example: Industrial service provider tracking B2B quotes',
      summary:
        'A facility maintenance inquiry arrives, gets assigned to the regional lead, moves to Proposal Sent with an automatic follow-up task, and stays visible in manager pipeline reviews.',
      records: [
        { label: 'Example lead', value: 'Oakridge Manufacturing — Annual Maintenance Plan' },
        { label: 'Assigned owner', value: 'Priya Nair · Commercial Accounts' },
        { label: 'Current stage', value: 'Proposal Sent (3 days in stage)' },
        { label: 'Next follow-up task', value: 'Confirm scope call · Due tomorrow 10:00' },
      ],
    },
    ctaLabel: 'Enquire about Custom CRM',
  },
  {
    slug: 'custom-erp',
    name: 'Custom ERP',
    category: 'Custom Systems',
    iconKey: 'layers',
    businessUseCase:
      'Unify purchase requests, multi-level approvals, goods receipt, inventory updates, and finance handoffs across operational teams.',
    overview:
      'Custom ERP connects the operational backbone of your business—linking procurement, department approvals, warehouse receiving, live inventory, and finance handoffs inside one tailored system built around your existing infrastructure.',
    businessProblem:
      'Growing operations often run procurement in emails, stock counts in spreadsheets, and billing in separate accounting tools—creating stock discrepancies, delayed approvals, and slow month-end reconciliation.',
    capabilities: [
      {
        title: 'Role-tailored operational stages',
        detail:
          'Gives operations, approvers, warehouse staff, and finance teams dedicated queues tailored to their exact responsibilities.',
      },
      {
        title: 'Threshold-based approval routing',
        detail:
          'Routes purchase requests to department leads or finance automatically based on spend limits and category rules.',
      },
      {
        title: 'Goods receipt & stock updates',
        detail:
          'Updates inventory levels immediately when warehouse teams verify delivered quantities and flag partial shipments.',
      },
      {
        title: 'Existing-system integration',
        detail:
          'Adapts to your current accounting package, barcode workflow, or vendor spreadsheets where replacement is unnecessary.',
      },
    ],
    workflowLayout: 'approval-ledger',
    workflowHeading: 'Connected procurement, receiving, and finance ledger',
    workflowIntro:
      'Each department acts on verified data from the prior stage, keeping inventory balances and financial commitments aligned.',
    workflowSteps: [
      {
        stepNumber: '01',
        title: 'Purchase Request',
        owner: 'Operations / Procurement Team',
        dataMoved: 'Requested SKUs, quantities, cost center, vendor',
        description:
          'Operations staff submit a structured purchase request specifying required items, project code, and delivery site.',
        outcome: 'Request logged with budget check and unique PR number.',
        mode: 'human-review',
      },
      {
        stepNumber: '02',
        title: 'Spend Approval',
        owner: 'Department Manager / Finance',
        dataMoved: 'Approval threshold, budget remaining, sign-off timestamp',
        description:
          'Requests route automatically to the right approver based on amount and category; approved requests issue a purchase order.',
        outcome: 'Authorized PO generated with full approval history.',
        mode: 'human-review',
      },
      {
        stepNumber: '03',
        title: 'Goods Receipt',
        owner: 'Warehouse / Receiving Team',
        dataMoved: 'PO reference, received count, damaged/backorder notes',
        description:
          'When stock arrives, warehouse staff record actual quantities received against the PO and log any shortages.',
        outcome: 'Verified receipt note (GRN) recorded against the order.',
        mode: 'human-review',
      },
      {
        stepNumber: '04',
        title: 'Inventory Update',
        owner: 'Inventory Ledger (Automated)',
        dataMoved: 'SKU stock delta, warehouse location, reorder status',
        description:
          'Confirmed goods receipt automatically increments on-hand stock across the relevant warehouse location.',
        outcome: 'Sales and operations see accurate available stock immediately.',
        mode: 'automated',
      },
      {
        stepNumber: '05',
        title: 'Finance Handoff',
        owner: 'Finance & Accounting Team',
        dataMoved: '3-way match (PO + GRN + vendor invoice)',
        description:
          'Finance receives matched PO and goods-receipt records ready for payment scheduling or export to your accounting software.',
        outcome: 'Clean audit trail from request to payable entry.',
        mode: 'conditional',
      },
    ],
    workflowCalloutTitle: 'Where implementation depends on your existing systems',
    workflowCalloutBody:
      'Every company already runs core tools—such as QuickBooks, Xero, Tally, SAP, or existing warehouse scanners. During scoping, we map which ERP modules live natively in your new system and which stages connect via API or structured export to the accounting and warehouse tools you want to keep.',
    example: {
      contextLabel: 'Example · Purchase-to-Pay Operational Record',
      title: 'Example: Multi-branch supplier restocking raw materials',
      summary:
        'A branch supervisor submits a restocking request. Finance approves it online, the warehouse verifies 48 of 50 units received, inventory updates by 48 units, and Finance sees the partial match before paying the vendor invoice.',
      records: [
        { label: 'Stage 1 · Procurement', value: 'PR-2041 submitted by Branch Operations' },
        { label: 'Stage 2 · Approval', value: 'Approved by Operations Director · PO issued' },
        { label: 'Stage 3–4 · Warehouse', value: '48/50 units received · Stock updated (+48)' },
        { label: 'Stage 5 · Finance', value: '3-way match queued with 2-unit variance note' },
      ],
    },
    ctaLabel: 'Enquire about Custom ERP',
  },
];

export const SERVICE_BY_SLUG: Record<ServiceSlug, ServiceOffering> = SERVICES.reduce(
  (acc, service) => {
    acc[service.slug] = service;
    return acc;
  },
  {} as Record<ServiceSlug, ServiceOffering>,
);

export function getServiceBySlug(slug: string | undefined): ServiceOffering | undefined {
  if (!slug) return undefined;
  return (SERVICES as ReadonlyArray<ServiceOffering>).find((service) => service.slug === slug);
}
