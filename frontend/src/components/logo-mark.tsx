import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden className={cn('size-7 shrink-0', className)}>
      <rect width="48" height="48" rx="11" fill="#0B1F3A" />
      <path d="M13 33 C 18 21, 29 19, 35 13" stroke="#F97316" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 6.5" />
      <circle cx="13" cy="33" r="3.5" fill="#0B1F3A" stroke="#FFFFFF" strokeWidth="2.5" />
      <circle cx="35" cy="13" r="4" fill="#F97316" />
    </svg>
  );
}
