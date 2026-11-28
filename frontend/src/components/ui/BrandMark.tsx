import { Link } from 'react-router-dom';
import { BRAND } from '../../content/brand';

interface BrandMarkProps {
  variant?: 'compact' | 'wide';
  tone?: 'default' | 'inverse';
  showTagline?: boolean;
  asLink?: boolean;
}

export function BrandMark({
  variant = 'compact',
  tone = 'default',
  showTagline = false,
  asLink = true,
}: BrandMarkProps) {
  const isWide = variant === 'wide';

  const content = (
    <>
      <span className={`brand-frame ${isWide ? 'brand-frame--wide' : 'brand-frame--compact'}`}>
        <img
          src={isWide ? BRAND.wideLogoSrc : BRAND.squareLogoSrc}
          alt={isWide ? BRAND.wideLogoAlt : ''}
          aria-hidden={isWide ? undefined : true}
          className={isWide ? 'brand-logo-wide-img' : 'brand-logo-square-img'}
          width={
            isWide ? BRAND.wideLogoDimensions.width : BRAND.squareLogoDimensions.width
          }
          height={
            isWide ? BRAND.wideLogoDimensions.height : BRAND.squareLogoDimensions.height
          }
          decoding="async"
        />
      </span>
      {!isWide ? (
        <span className="brand-wordmark">
          <span className="brand-name">{BRAND.name}</span>
          {showTagline ? <span className="brand-tagline">{BRAND.tagline}</span> : null}
        </span>
      ) : null}
    </>
  );

  if (!asLink) {
    return (
      <div className={`brand-link ${tone === 'inverse' ? 'brand-link--inverse' : ''}`}>
        {content}
      </div>
    );
  }

  return (
    <Link
      to="/"
      className={`brand-link ${tone === 'inverse' ? 'brand-link--inverse' : ''}`}
      aria-label={`${BRAND.name} — Home`}
    >
      {content}
    </Link>
  );
}
