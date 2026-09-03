import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface AuthFeature {
  icon: LucideIcon;
  label: string;
}

export function AuthLayout({
  heading,
  subheading,
  features,
  children,
}: {
  heading: string;
  subheading: string;
  features: AuthFeature[];
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-5xl px-6 py-12 lg:py-16">
      <div className="grid overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-line lg:grid-cols-2">
        <div className="relative hidden flex-col justify-between bg-navy px-10 py-12 text-white lg:flex">
          <div>
            <h1 className="max-w-sm font-heading text-4xl font-extrabold leading-tight">{heading}</h1>
            <p className="mt-3 max-w-xs text-sm text-white/70">{subheading}</p>
            <ul className="mt-10 flex flex-col gap-4">
              {features.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 text-sm font-medium text-white/90">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-transit">
                    <Icon className="size-4" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div aria-hidden className="relative h-20">
            <svg className="absolute inset-0 size-full text-white/20" viewBox="0 0 220 70" fill="none">
              <path d="M15 60 C 70 15, 140 15, 205 25" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 5" />
            </svg>
            <span className="absolute bottom-3 left-3 size-3 rounded-full border-2 border-transit bg-navy" />
            <span className="absolute right-4 top-4 size-3 rounded-full border-2 border-transit bg-navy" />
          </div>

          <p className="text-xs text-white/50">Ride together. Spend less.</p>
        </div>

        <div className="px-6 py-10 sm:px-10 sm:py-12">{children}</div>
      </div>
    </section>
  );
}
