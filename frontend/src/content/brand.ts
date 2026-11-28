export interface BrandConfig {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly wideLogoSrc: string;
  readonly wideLogoAlt: string;
  readonly wideLogoDimensions: { readonly width: number; readonly height: number };
  readonly squareLogoSrc: string;
  readonly squareLogoAlt: string;
  readonly squareLogoDimensions: { readonly width: number; readonly height: number };
  readonly summary: string;
}

/**
 * Centralized agency branding configuration.
 * Replace any field or swap files in `public/brand/` to update brand identity site-wide.
 */
export const BRAND: BrandConfig = {
  name: 'Converza Solutions',
  shortName: 'Converza',
  tagline: 'Automate. Simplify. Grow.',
  wideLogoSrc: `${import.meta.env.BASE_URL}brand/converza-logo.jpg`,
  wideLogoAlt: 'Converza Solutions — Automate. Simplify. Grow.',
  wideLogoDimensions: { width: 1024, height: 576 },
  squareLogoSrc: `${import.meta.env.BASE_URL}brand/converza-logo-square.jpg`,
  squareLogoAlt: 'Converza Solutions emblem — metallic C with blue orbit',
  squareLogoDimensions: { width: 1024, height: 1024 },
  summary:
    'We help business owners, sales teams, and operations managers replace manual handoffs with reliable automations and custom business software.',
};
