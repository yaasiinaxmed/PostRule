import { ShieldBracketMark } from "./marks";

export function BrandMark({ size = 28 }: { size?: number }) {
  return <ShieldBracketMark size={size} />;
}

export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2 text-fg">
      <BrandMark size={size} />
      <span className="text-[18px] font-semibold tracking-tight">PostRule</span>
    </span>
  );
}
