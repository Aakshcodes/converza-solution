export interface CrmReview {
  readonly id: string;
  readonly quote: string;
  readonly attribution: string;
  readonly roleOrCompany?: string;
  readonly approved: boolean;
}

/**
 * Editable data source for the "What CRM clients say" homepage carousel.
 *
 * How to publish real CRM client reviews:
 * 1. Add each approved quote object to `CRM_REVIEWS` below with `approved: true`.
 * 2. Keep `quote` concise, `attribution` set to the approved customer name,
 *    and optionally set `roleOrCompany`.
 * 3. While `CRM_REVIEWS` has no items with `approved: true`, the section stays
 *    hidden on the public production site and renders clearly labeled preview
 *    placeholders in local development (`import.meta.env.DEV`) only.
 */
export const CRM_REVIEWS: ReadonlyArray<CrmReview> = [];

/**
 * Development-only preview entries used to verify single-card and multi-card
 * carousel layout, controls, and responsiveness before real quotes are added.
 * Never rendered in production builds.
 */
export const DEV_PREVIEW_CRM_REVIEWS: ReadonlyArray<CrmReview> = [
  {
    id: 'preview-1',
    quote:
      'Development preview card 1: Replace this placeholder in src/content/crmReviews.ts with an approved client quote describing their delivered custom CRM.',
    attribution: 'Client Attribution Placeholder',
    roleOrCompany: 'Role or Company Placeholder',
    approved: false,
  },
  {
    id: 'preview-2',
    quote:
      'Development preview card 2: Add a second approved quote to enable desktop two-card view and manual previous/next carousel navigation.',
    attribution: 'Client Attribution Placeholder',
    roleOrCompany: 'Role or Company Placeholder',
    approved: false,
  },
  {
    id: 'preview-3',
    quote:
      'Development preview card 3: Swipe on touch devices or use keyboard arrow keys and pagination controls to step through delivered CRM reviews.',
    attribution: 'Client Attribution Placeholder',
    roleOrCompany: 'Role or Company Placeholder',
    approved: false,
  },
];

export function getDisplayCrmReviews(
  overrideReviews?: ReadonlyArray<CrmReview>,
  isDev = import.meta.env.DEV,
): {
  reviews: ReadonlyArray<CrmReview>;
  isDevPreview: boolean;
} {
  if (overrideReviews !== undefined) {
    const approved = overrideReviews.filter((r) => r.approved);
    return { reviews: approved, isDevPreview: false };
  }

  const approved = CRM_REVIEWS.filter((r) => r.approved);
  if (approved.length > 0) {
    return { reviews: approved, isDevPreview: false };
  }

  if (isDev) {
    return { reviews: DEV_PREVIEW_CRM_REVIEWS, isDevPreview: true };
  }

  return { reviews: [], isDevPreview: false };
}
