import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { forgotPassword, resetPassword } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OtpInput } from '@/components/ui/otp-input';

const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCooldown = useCallback(() => {
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownRef.current!);
          cooldownRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  async function handleSendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await forgotPassword({ email });
      setStep('reset');
      startCooldown();
      toast.info('If that email is registered, a reset code was sent.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(otp)) {
      setError('Enter the 6-digit code.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await resetPassword({ email, otp, password });
      toast.success('Password reset. Sign in with your new password.');
      navigate('/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    try {
      await forgotPassword({ email });
      startCooldown();
      toast.info('If that email is registered, a new code was sent.');
    } catch {
      toast.error('Could not resend code right now. Please try again shortly.');
    }
  }

  return (
    <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-sm flex-col justify-center px-6 py-16">
      <div className="rounded-2xl bg-card p-6 ring-1 ring-line/60">
        <div className="flex items-center gap-2">
          <span className={`h-1.5 flex-1 rounded-full ${step === 'email' ? 'bg-transit' : 'bg-transit/30'}`} />
          <span className={`h-1.5 flex-1 rounded-full ${step === 'reset' ? 'bg-transit' : 'bg-line'}`} />
        </div>
        <h1 className="mt-4 font-heading text-2xl font-medium text-ink">
          {step === 'email' ? 'Forgot password' : 'Reset your password'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {step === 'email'
            ? "Enter your college email and we'll send you a reset code."
            : `Enter the 6-digit code sent to ${email} and choose a new password.`}
        </p>
        <div className="mt-6">
          {step === 'email' ? (
            <form className="flex flex-col gap-4" onSubmit={handleSendCode}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">College email</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Sending code…' : 'Send reset code'}
              </Button>
            </form>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={handleResetPassword}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="otp">Reset code</Label>
                <OtpInput id="otp" value={otp} onChange={setOtp} disabled={isSubmitting} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  At least 8 characters, with an uppercase letter, lowercase letter, and a number.
                </p>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Resetting…' : 'Reset password'}
              </Button>
              <Button type="button" variant="ghost" onClick={handleResend} disabled={resendCooldown > 0}>
                {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
              </Button>
            </form>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Remembered your password?{' '}
        <Link to="/login" className="font-medium text-transit hover:underline">
          Sign in
        </Link>
      </p>
    </section>
  );
}
