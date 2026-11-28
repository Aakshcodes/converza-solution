import type { AdminInquiryRecord } from '../../features/auth/types';

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatLastVisit(iso: string | null | undefined): string {
  if (!iso) return 'Never visited';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return `Just now · ${formatDateTime(iso)}`;
  if (diffMin < 60) return `${diffMin}m ago · ${formatDateTime(iso)}`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago · ${formatDateTime(iso)}`;
  return formatDateTime(iso);
}

export function isOnlineRecently(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms <= 5 * 60_000;
}

export function summarizeUserAgent(ua: string | null | undefined): string {
  if (!ua) return 'Unknown device';
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser';
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : 'Device';
  return `${browser} · ${os}`;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function emailBadgeTone(status: AdminInquiryRecord['emailStatus']) {
  switch (status) {
    case 'sent':
      return 'success' as const;
    case 'failed':
      return 'error' as const;
    case 'pending':
      return 'warn' as const;
    default:
      return 'neutral' as const;
  }
}

export function statusBadgeTone(status: AdminInquiryRecord['status']) {
  switch (status) {
    case 'qualified':
      return 'success' as const;
    case 'contacted':
      return 'info' as const;
    case 'archived':
      return 'neutral' as const;
    default:
      return 'warn' as const;
  }
}
