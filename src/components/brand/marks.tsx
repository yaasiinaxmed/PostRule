import type { SVGProps } from "react";

export type MarkId = "shield-bracket" | "ledger-rule" | "p-monogram";

export const DEFAULT_MARK: MarkId = "shield-bracket";
export const MARK_STORAGE_KEY = "postrule.brand-mark";

type MarkProps = SVGProps<SVGSVGElement> & { size?: number; title?: string };

/** Teal that reads well on both themes (resolves to the theme's link color). */
const ACCENT = "var(--pr-link, #00807C)";

/**
 * Primary mark: Shield + Rule Bracket.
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

/** Alternate mark: Postmortem Ledger — a page whose last line becomes a rule. */
export function LedgerRuleMark({ size = 28, title = "PostRule", ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path d="M14 6.5H39.5L50 17V57.5H14V6.5Z" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
      <path d="M39.5 6.5V17H50" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
      <path d="M21 28H43M21 36H43" stroke="currentColor" strokeOpacity="0.35" strokeWidth="4" strokeLinecap="round" />
      <path d="M21 46H35" stroke={ACCENT} strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="42" cy="46" r="4" fill={ACCENT} />
    </svg>
  );
}

/** Alternate mark: P-Rule Monogram — a bracket-built "P" over a rule bar. */
export function PMonogramMark({ size = 28, title = "PostRule", ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path
        d="M20 48V12H35C42.5 12 47 16.8 47 24S42.5 36 35 36H20"
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M29 52H47" stroke={ACCENT} strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  );
}

export const MARKS: Record<
  MarkId,
  { name: string; tagline: string; description: string; Component: (p: MarkProps) => React.JSX.Element }
> = {
  "shield-bracket": {
    name: "Shield + Rule Bracket",
    tagline: "Primary",
    description: "A shield around a bracketed rule, closed by a check: changes protected by rules you can audit.",
    Component: ShieldBracketMark,
  },
  "ledger-rule": {
    name: "Postmortem Ledger",
    tagline: "Alternate",
    description: "A postmortem page whose last line becomes a rule.",
    Component: LedgerRuleMark,
  },
  "p-monogram": {
    name: "P-Rule Monogram",
    tagline: "Alternate",
    description: "A bracket-built “P” over a rule bar. Compact for small sizes.",
    Component: PMonogramMark,
  },
};

export function isMarkId(value: unknown): value is MarkId {
  return typeof value === "string" && value in MARKS;
}
