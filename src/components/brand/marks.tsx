import type { SVGProps } from "react";

type MarkProps = SVGProps<SVGSVGElement> & { size?: number; title?: string };

/** Teal that reads well on both themes (resolves to the theme's link color). */
const ACCENT = "var(--pr-link, #00807C)";

/**
 * PostRule mark: Shield + Rule Bracket.
 * A shield (protection before shipping) around square brackets (a rule) closed by a check.
 * Strokes use currentColor so the mark follows the surrounding text color.
 */
export function ShieldBracketMark({ size = 28, title = "PostRule", ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path
        d="M32 5 55 12.8V30c0 14.3-9.7 24.7-23 29C18.7 54.7 9 44.3 9 30V12.8L32 5Z"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path d="M25 21.5H20V42.5H25" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39 21.5H44V42.5H39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26.5 32.5 30.5 36.5 38 28" stroke={ACCENT} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
