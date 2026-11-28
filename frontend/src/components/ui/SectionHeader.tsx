interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  headingAs?: 'h1' | 'h2';
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  headingAs = 'h2',
}: SectionHeaderProps) {
  const Heading = headingAs;
  return (
    <div className="section-header">
      <span className="eyebrow">{eyebrow}</span>
      <Heading className={headingAs === 'h1' ? 'heading-page' : 'heading-section'}>
        {title}
      </Heading>
      {description ? <p className="text-body">{description}</p> : null}
    </div>
  );
}
