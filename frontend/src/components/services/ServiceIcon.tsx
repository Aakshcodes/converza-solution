import {
  Kanban,
  Layers,
  Smartphone,
  Target,
  Workflow,
} from 'lucide-react';
import type { ServiceOffering } from '../../content/services';

interface ServiceIconProps {
  iconKey: ServiceOffering['iconKey'];
  size?: number;
}

function WhatsAppMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 2C6.48 2 2 6.38 2 11.78c0 1.92.57 3.71 1.54 5.22L2.5 21.5l4.66-1.21A10.1 10.1 0 0 0 12 21.56c5.52 0 10-4.38 10-9.78C22 6.38 17.52 2 12 2Z"
        fill="#25D366"
      />
      <path
        d="M16.95 14.62c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.18-.71-.63-1.19-1.41-1.33-1.65-.14-.24-.01-.37.11-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.19-.47-.39-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.69 2.58 4.1 3.62.57.25 1.02.4 1.37.51.57.18 1.09.16 1.5.1.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function LinkedInMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2" />
      <path
        d="M7.55 9.75H5.05V17.75H7.55V9.75ZM6.3 5.8C5.47 5.8 4.85 6.42 4.85 7.22C4.85 8.01 5.47 8.64 6.28 8.64H6.3C7.14 8.64 7.75 8.01 7.75 7.22C7.73 6.42 7.14 5.8 6.3 5.8ZM15.22 9.56C13.86 9.56 13.08 10.31 12.74 10.85V9.75H10.25C10.28 10.45 10.25 17.75 10.25 17.75H12.74V13.28C12.74 13.04 12.76 12.8 12.83 12.63C13.03 12.15 13.48 11.65 14.24 11.65C15.23 11.65 15.63 12.41 15.63 13.52V17.75H18.12V13.19C18.12 10.74 16.82 9.56 15.22 9.56Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function ServiceIcon({ iconKey, size = 20 }: ServiceIconProps) {
  switch (iconKey) {
    case 'message':
      return <WhatsAppMark size={Math.max(size + 2, 22)} />;
    case 'linkedin':
      return <LinkedInMark size={Math.max(size + 2, 22)} />;
    case 'target':
      return <Target size={size} aria-hidden="true" />;
    case 'smartphone':
      return <Smartphone size={size} aria-hidden="true" />;
    case 'workflow':
      return <Workflow size={size} aria-hidden="true" />;
    case 'kanban':
      return <Kanban size={size} aria-hidden="true" />;
    case 'layers':
      return <Layers size={size} aria-hidden="true" />;
  }
}
