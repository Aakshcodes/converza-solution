# Backend Integration Handoff (Part B)

This folder is reserved for the **Part B** inquiry submission backend. Per Part A scope, no database, credentials, outbound messaging, or live submission endpoint is implemented here yet.

## Frontend Integration Boundary

The Part A frontend isolates inquiry submission behind a typed boundary in:

- `frontend/src/features/inquiries/types.ts` (`InquiryPayload`, `InquiryDraft`, `InquirySubmissionResult`)
- `frontend/src/features/inquiries/validation.ts` (`validateInquiryDraft`, `normalizePhoneInput`)
- `frontend/src/features/inquiries/submitInquiry.ts` (`createInquiryPayload`, `submitInquiryDraft`)

In Part A, `submitInquiryDraft` returns a local preview-only result and does not issue network requests or log personal fields to the browser console.

## Expected Part B Endpoint Contract

When Part B is implemented, `submitInquiryDraft` should `POST` the typed `InquiryPayload` JSON to an endpoint such as `POST /api/inquiries` (configured via an environment variable such as `VITE_API_BASE_URL`).

### Request Body (`InquiryPayload`)

```json
{
  "serviceSlug": "custom-crm",
  "serviceName": "Custom CRM",
  "isGeneralGuidance": false,
  "contactNumber": "+1 555 234 5678",
  "workEmail": "alex@company.com",
  "companyName": "Northbridge Logistics",
  "message": "We want leads from WhatsApp and web forms to enter a single CRM pipeline with automatic owner assignment.",
  "sourcePath": "/services/custom-crm",
  "capturedAt": "2026-11-28T10:15:00.000Z"
}
```

### Field Notes

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `serviceSlug` | `string \| null` | Slug from `frontend/src/content/services.ts`, or `null` when `"help-me-choose"` is selected. |
| `serviceName` | `string` | Human-readable service name or `"Help me choose"`. |
| `isGeneralGuidance` | `boolean` | `true` when the visitor selects `"Help me choose"`. |
| `contactNumber` | `string` | Required. Accepts international formats (`+`, digits, spaces, hyphens, parentheses); server should validate E.164 or normalized digit length (7–15 digits). |
| `workEmail` | `string` | Required. Validated email address; trim whitespace and normalize casing server-side. |
| `companyName` | `string` | Required. Real-world company names including punctuation, hyphens, and non-ASCII characters. |
| `message` | `string` | Required. Description of the workflow or operational bottleneck the visitor wants to improve. |
| `sourcePath` | `string` | Route pathname where the inquiry dialog was opened (no query/PII parameters). |
| `capturedAt` | `string` | ISO-8601 UTC timestamp generated when the payload is prepared. |

### Expected Responses

- **`201 Created`**: `{ "id": "<inquiry_id>", "status": "received", "receivedAt": "<iso_timestamp>" }`
- **`400 Bad Request` / `422 Unprocessable Entity`**: `{ "message": "Validation failed", "fieldErrors": { "workEmail": "..." } }`
- **`429 Too Many Requests` / `5xx`**: Return structured `{ "message": "..." }` so the frontend can surface a non-destructive retry banner while preserving the user's entered draft in memory.

## Security & Privacy Checklist for Part B

1. Validate and sanitize all fields server-side before persisting or routing notifications.
2. Add rate limiting and abuse protection (e.g., per-IP throttling) on `POST /api/inquiries`.
3. Never echo personal details into URLs or public error responses.
4. Store secrets (database URLs, webhook/email credentials) in backend environment variables only, never in `frontend/`.
