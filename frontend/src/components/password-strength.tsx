import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

interface Requirement {
  label: string;
  test: (password: string) => boolean;
}

const REQUIREMENTS: Requirement[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One number', test: (p) => /\d/.test(p) },
  { label: 'One special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function getStrength(password: string) {
  const met = REQUIREMENTS.filter((r) => r.test(password)).length;
  if (met <= 1) return { score: 1, label: 'Weak' };
  if (met === 2) return { score: 2, label: 'Good' };
  return { score: 3, label: 'Strong' };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { score, label } = getStrength(password);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {[1, 2, 3].map((segment) => (
            <span
              key={segment}
              className={cn(
                'h-1.5 flex-1 rounded-full bg-line',
                segment <= score && (score === 1 ? 'bg-destructive' : score === 2 ? 'bg-amber' : 'bg-transit')
              )}
            />
          ))}
        </div>
        <span
          className={cn(
            'text-xs font-medium',
            score === 1 && 'text-destructive',
            score === 2 && 'text-amber-600',
            score === 3 && 'text-transit'
          )}
        >
          {label}
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {REQUIREMENTS.map((req) => {
          const met = req.test(password);
          return (
            <li key={req.label} className={cn('flex items-center gap-1.5 text-xs', met ? 'text-transit' : 'text-muted-foreground')}>
              <Check className={cn('size-3', !met && 'opacity-30')} />
              {req.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
