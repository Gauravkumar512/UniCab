import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { formatStubDate, formatStubTime } from '@/lib/datetime';
import { cn } from '@/lib/utils';

export type StubTone = 'active' | 'pending' | 'accepted' | 'declined' | 'done' | 'expired';

const TONE_STYLES: Record<StubTone, string> = {
  active: 'bg-transit/10 text-transit',
  accepted: 'bg-transit/10 text-transit',
  pending: 'bg-amber/20 text-[#7a4a12]',
  done: 'bg-muted text-muted-foreground',
  expired: 'bg-muted text-muted-foreground',
  declined: 'bg-destructive/10 text-destructive',
};

export function StatusPill({ label, tone }: { label: string; tone: StubTone }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize',
        TONE_STYLES[tone]
      )}
    >
      {(tone === 'active' || tone === 'accepted') && <span className="size-1.5 shrink-0 rounded-full bg-transit" />}
      {label}
    </span>
  );
}

export function RouteLine({ from, to }: { from: string; to: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-heading text-base font-semibold leading-snug text-ink sm:text-lg">
      <span className="inline-flex min-w-0 items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full border-2 border-navy" aria-hidden />
        <span className="truncate">{from}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-transit" aria-hidden />
      <span className="inline-flex min-w-0 items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full bg-transit" aria-hidden />
        <span className="truncate">{to}</span>
      </span>
    </div>
  );
}

export function TripStubSkeleton() {
  return (
    <div className="flex animate-pulse flex-col overflow-hidden rounded-2xl bg-stub ring-1 ring-line sm:flex-row">
      <div className="flex flex-1 flex-col gap-2.5 p-4 sm:p-5">
        <div className="h-4 w-28 rounded bg-line/50" />
        <div className="mt-1 h-5 w-20 rounded bg-line/40" />
      </div>
      <div className="flex shrink-0 flex-row items-center gap-3 border-t border-dashed border-line px-4 py-3 sm:w-[152px] sm:flex-col sm:justify-center sm:border-t-0 sm:border-l sm:py-4">
        <div className="h-5 w-16 rounded-full bg-line/40" />
      </div>
    </div>
  );
}

export function TripStub({
  primary,
  secondary,
  travelAt,
  status,
  action,
}: {
  primary: ReactNode;
  secondary?: ReactNode;
  travelAt: string;
  status?: { label: string; tone: StubTone };
  action?: ReactNode;
}) {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-2xl bg-stub shadow-xs ring-1 ring-line transition hover:ring-transit/30 sm:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5">
        {primary}
        {secondary && <div className="text-sm text-muted-foreground">{secondary}</div>}
        <p className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-lg font-semibold text-ink sm:text-xl">{formatStubTime(travelAt)}</span>
          <span className="text-xs text-muted-foreground">{formatStubDate(travelAt)}</span>
        </p>
      </div>

      <div className="relative flex shrink-0 flex-row items-center justify-between gap-3 border-t border-dashed border-line px-4 py-3 sm:w-[160px] sm:flex-col sm:items-center sm:justify-center sm:border-t-0 sm:border-l sm:px-4 sm:py-4">
        <span className="absolute left-0 top-0 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-platform" />
        <span className="absolute right-0 top-0 size-5 translate-x-1/2 -translate-y-1/2 rounded-full bg-platform sm:right-auto sm:bottom-0 sm:left-0 sm:top-auto sm:-translate-x-1/2 sm:translate-y-1/2" />
        {status && <StatusPill label={status.label} tone={status.tone} />}
        {action}
      </div>
    </div>
  );
}
