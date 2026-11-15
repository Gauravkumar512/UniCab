import { ArrowLeft, KeyRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { forgotPassword, resetPassword } from '@/api/auth';
import { ApiError } from '@/api/client';
import { PasswordStrengthMeter } from '@/components/password-strength';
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
  const [confirmPassword, setConfirmPassword] = useState('');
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
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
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
    <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-sm flex-col justify-center px-6 py-16">
      <div className="relative overflow-hidden rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
        {step === 'reset' && (
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transit to-amber" />
        )}
        {step === 'email' && (
          <span className="flex size-12 items-center justify-center rounded-full bg-transit/10 text-transit">
            <KeyRound className="size-5" />
          </span>
        )}
        <h1 className="mt-4 font-heading text-2xl font-bold text-ink">
          {step === 'email' ? 'Forgot your password?' : 'Create a new password'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {step === 'email'
            ? "No worries. Enter your college email and we'll help you reset your password."
            : 'Choose a password you haven\'t used before.'}
        </p>
        <div className="mt-6">
          {step === 'email' ? (
            <form className="flex flex-col gap-4" onSubmit={handleSendCode}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">College email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@college.edu"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="w-full bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Sending code…' : 'Continue'}
              </Button>
            </form>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={handleResetPassword}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="otp">Reset code sent to {email}</Label>
                <OtpInput id="otp" value={otp} onChange={setOtp} disabled={isSubmitting} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter new password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordStrengthMeter password={password} />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="confirmPassword">Confirm new password</Label>
                  {confirmPassword && (
                    <span className={confirmPassword === password ? 'text-xs font-medium text-transit' : 'text-xs font-medium text-destructive'}>
                      {confirmPassword === password ? 'Match ✓' : 'No match'}
                    </span>
                  )}
                </div>
                <Input
                  id="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="w-full bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Resetting…' : 'Update password'}
              </Button>
              <Button type="button" variant="ghost" onClick={handleResend} disabled={resendCooldown > 0}>
                {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
              </Button>
            </form>
          )}
        </div>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-sm text-muted-foreground">
        {step === 'reset' && <ArrowLeft className="size-3.5" />}
        {step === 'email' && 'Remembered your password? '}
        <Link to="/login" className="font-medium text-transit hover:underline">
          {step === 'reset' ? 'Back to sign in' : 'Sign in'}
        </Link>
      </p>
    </section>
  );
}
