type SectionTitleProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  as?: "h1" | "h2";
};

export function SectionTitle({
  eyebrow,
  title,
  description,
  as: Heading = "h2",
}: SectionTitleProps) {
  return (
    <div className="max-w-2xl">
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      <Heading className="font-display text-4xl leading-tight tracking-tight sm:text-5xl">
        {title}
      </Heading>
      {description && (
        <p className="mt-5 max-w-xl text-base leading-8 text-muted">{description}</p>
      )}
    </div>
  );
}
