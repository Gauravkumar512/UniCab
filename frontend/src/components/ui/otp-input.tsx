import * as React from 'react';
import { useCallback, useRef } from 'react';

import { cn } from '@/lib/utils';

const OTP_LENGTH = 6;

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

function OtpInput({ value, onChange, disabled = false, className, id }: OtpInputProps) {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const digits = value.padEnd(OTP_LENGTH, ' ').slice(0, OTP_LENGTH).split('');

  const focusInput = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(index, OTP_LENGTH - 1));
    inputsRef.current[clamped]?.focus();
  }, []);

  const updateDigit = useCallback(
    (index: number, digit: string) => {
      const next = [...digits];
      next[index] = digit;
      onChange(next.join('').replace(/\s/g, ''));
    },
    [digits, onChange]
  );

  const handleChange = useCallback(
    (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;

      // Handle paste via onChange (some browsers trigger this instead of onPaste)
      if (val.length > 1) {
        const pasted = val.replace(/\D/g, '').slice(0, OTP_LENGTH);
        onChange(pasted);
        focusInput(Math.min(pasted.length, OTP_LENGTH - 1));
        return;
      }

      const char = val.replace(/\D/g, '');
      if (!char) {
        updateDigit(index, '');
        return;
      }

      updateDigit(index, char);
      if (index < OTP_LENGTH - 1) {
        focusInput(index + 1);
      }
    },
    [focusInput, onChange, updateDigit]
  );

  const handleKeyDown = useCallback(
    (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Backspace') {
        if (digits[index]) {
          updateDigit(index, '');
        } else if (index > 0) {
          updateDigit(index - 1, '');
          focusInput(index - 1);
        }
        e.preventDefault();
      } else if (e.key === 'ArrowLeft' && index > 0) {
        focusInput(index - 1);
        e.preventDefault();
      } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
        focusInput(index + 1);
        e.preventDefault();
      }
    },
    [digits, focusInput, updateDigit]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
      if (pasted) {
        onChange(pasted);
        focusInput(Math.min(pasted.length, OTP_LENGTH - 1));
      }
    },
    [focusInput, onChange]
  );

  const handleFocus = useCallback((e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
  }, []);

  return (
    <div className={cn('flex w-full items-center justify-center gap-1.5 sm:gap-2.5', className)} id={id}>
      {digits.map((digit, i) => (
        <React.Fragment key={i}>
          {i === 3 && (
            <span
              className="mx-0.5 shrink-0 text-base font-medium text-muted-foreground select-none sm:text-lg"
              aria-hidden
            >
              –
            </span>
          )}
          <input
            ref={(el) => {
              inputsRef.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            pattern="[0-9]"
            maxLength={1}
            disabled={disabled}
            value={digit.trim()}
            onChange={(e) => handleChange(i, e)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            onFocus={handleFocus}
            aria-label={`Digit ${i + 1}`}
            className={cn(
              'h-11 w-9 shrink-0 rounded-xl border-2 bg-muted/30 text-center font-mono text-lg font-semibold shadow-sm sm:h-12 sm:w-10 sm:rounded-2xl sm:text-xl md:h-14 md:w-12 md:text-2xl',
              'outline-none transition-all duration-200',
              'border-input hover:border-ring/50',
              'focus:scale-105 focus:border-transit focus:bg-card focus:ring-4 focus:ring-transit/20',
              'disabled:pointer-events-none disabled:opacity-50',
              digit.trim() && 'border-transit/60 bg-transit/5 text-transit'
            )}
          />
        </React.Fragment>
      ))}
    </div>
  );
}

export { OtpInput };
