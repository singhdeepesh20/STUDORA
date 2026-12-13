import { cn } from '@/lib/utils';

/** STUDORA mark: two arcs in sync. */
export function Logo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={cn('shrink-0', className)}>
      <rect width="64" height="64" rx="15" fill="#174D35" />
      <path d="M44.5 25.5A14 14 0 0 0 19 27" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M19.5 38.5A14 14 0 0 0 45 37" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="45" cy="25.5" r="4" fill="#20C982" />
      <circle cx="19" cy="38.5" r="4" fill="#20C982" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('font-semibold tracking-[0.14em] text-[13px] text-ink', className)}>STUDORA</span>;
}
