type BrandMarkProps = { className?: string; title?: string };

export default function BrandMark({ className, title = "Símbolo LABURO" }: BrandMarkProps) {
  return (
    <svg className={className} viewBox="0 0 120 120" role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
      <path d="M60 8 105 34v52l-45 26L15 86V34L60 8Z" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
      <path d="M36 38v42h32" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m68 80 20-20-20-20" fill="none" stroke="#b7ff00" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="88" cy="60" r="5" fill="#c7ced0" />
    </svg>
  );
}
