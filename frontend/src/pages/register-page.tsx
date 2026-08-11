import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { register as registerRequest, resend, verify } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';

const COLLEGE_EMAIL_DOMAIN = import.meta.env.VITE_COLLEGE_EMAIL_DOMAIN;
const RESEND_COOLDOWN_SECONDS = 60;

export function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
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

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await registerRequest({ email, firstName, phone, password });
      setStep('otp');
      startCooldown();
      toast.success('Code sent — check your inbox.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await verify({ email, otp });
      try {
        await login(email, password);
        toast.success('Email verified. Welcome aboard!');
        navigate('/trips/search');
      } catch {
        toast.success('Email verified. Sign in to keep going.');
        navigate('/login');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    try {
      await resend({ email });
      startCooldown();
      toast.info('If that email has a pending registration, a new code was sent.');
    } catch {
      toast.error('Could not resend code right now. Please try again shortly.');
    }
  }

  return (
    <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-sm flex-col justify-center px-6 py-16">
      <div className="rounded-2xl bg-card p-6 ring-1 ring-line/60">
        <div className="flex items-center gap-2">
          <span className={`h-1.5 flex-1 rounded-full ${step === 'form' ? 'bg-transit' : 'bg-transit/30'}`} />
          <span className={`h-1.5 flex-1 rounded-full ${step === 'otp' ? 'bg-transit' : 'bg-line'}`} />
        </div>
        <h1 className="mt-4 font-heading text-2xl font-medium text-ink">
          {step === 'form' ? 'Create your account' : 'Verify your email'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {step === 'form'
            ? `Use your college email${COLLEGE_EMAIL_DOMAIN ? ` (@${COLLEGE_EMAIL_DOMAIN})` : ''}.`
            : `Enter the 6-digit code sent to ${email}.`}
        </p>
        <div className="mt-6">
          {step === 'form' ? (
            <form className="flex flex-col gap-4" onSubmit={handleRegister}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">College email</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">Password</Label>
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
                {isSubmitting ? 'Creating account…' : 'Create account'}
              </Button>
            </form>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={handleVerify}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="otp">Verification code</Label>
                <Input
                  id="otp"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  className="font-mono text-lg tracking-[0.3em]"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Verifying…' : 'Verify email'}
              </Button>
              <Button type="button" variant="ghost" onClick={handleResend} disabled={resendCooldown > 0}>
                {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
              </Button>
            </form>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-transit hover:underline">
          Sign in
        </Link>
      </p>
    </section>
  );
}
