import type { SVGProps } from "react";

export type MarkId = "shield-bracket" | "ledger-rule" | "p-monogram";

export const DEFAULT_MARK: MarkId = "shield-bracket";
export const MARK_STORAGE_KEY = "postrule.brand-mark";

type MarkProps = SVGProps<SVGSVGElement> & { size?: number; title?: string };

const TEAL = "#00C7B7";
const MINT = "#2CE8D7";
const INK = "#F0F7F9";
const SURFACE = "#0E1E25";
const BORDER = "#1E3A47";

/**
 * Concept 1 (primary): Shield + Rule Bracket.
 * A shield (protection before shipping) enclosing square brackets (a rule /
 * code boundary) with a check stroke (the verified invariant).
 */
export function ShieldBracketMark({ size = 32, title = "PostRule", ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path
        d="M32 4.5 55.5 12.5V30c0 14.6-9.9 25.2-23.5 29.5C18.4 55.2 8.5 44.6 8.5 30V12.5L32 4.5Z"
        fill={SURFACE}
        stroke={TEAL}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M24.5 21.5H19.5V42.5H24.5" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39.5 21.5H44.5V42.5H39.5" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 32.5 30.5 37 38.5 27.5" stroke={MINT} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Concept 2: Postmortem Ledger.
 * A folded postmortem page whose last line becomes a teal "rule" ending in a
 * gate node: the incident write-up turned into an enforceable line.
 */
export function LedgerRuleMark({ size = 32, title = "PostRule", ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <path d="M14 6.5H39.5L50 17V57.5H14V6.5Z" fill={SURFACE} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M39.5 6.5V17H50" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M21 27H43" stroke={BORDER} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M21 35H43" stroke={BORDER} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M21 46H35" stroke={TEAL} strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="42" cy="46" r="4" fill={MINT} />
    </svg>
  );
}

/**
 * Concept 3: P-Rule Monogram.
 * A geometric "P" drawn as an open bracket, underlined by a teal rule bar —
 * compact and legible at favicon sizes.
 */
export function PMonogramMark({ size = 32, title = "PostRule", ...props }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...props}>
      <title>{title}</title>
      <rect x="3" y="3" width="58" height="58" rx="14" fill={SURFACE} stroke={BORDER} strokeWidth="2" />
      <path
        d="M22 46V15H35.5C42 15 46 19.2 46 25.5S42 36 35.5 36H22"
        stroke={INK}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M30 49H46" stroke={TEAL} strokeWidth="5" strokeLinecap="round" />
      <circle cx="22" cy="49" r="3" fill={MINT} />
    </svg>
  );
}

export const MARKS: Record<
  MarkId,
  { name: string; tagline: string; description: string; Component: (p: MarkProps) => React.JSX.Element }
> = {
  "shield-bracket": {
    name: "Shield + Rule Bracket",
    tagline: "Primary mark",
    description:
      "A shield guarding a bracketed rule, closed by a verified check. Reads as “protected by rules you can audit.”",
    Component: ShieldBracketMark,
  },
  "ledger-rule": {
    name: "Postmortem Ledger",
    tagline: "Narrative mark",
    description:
      "A folded postmortem page whose final line becomes a teal rule with a gate node — the incident turned into policy.",
    Component: LedgerRuleMark,
  },
  "p-monogram": {
    name: "P-Rule Monogram",
    tagline: "Compact mark",
    description: "A bracket-built “P” underlined by a rule bar. Sharpest at 16px and in tight app chrome.",
    Component: PMonogramMark,
  },
};

export function isMarkId(value: unknown): value is MarkId {
  return typeof value === "string" && value in MARKS;
}
