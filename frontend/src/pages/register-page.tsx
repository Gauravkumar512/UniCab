import { EyeOff, Mail, ShieldCheck, Wallet } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { register as registerRequest, resend, verify } from '@/api/auth';
import { ApiError } from '@/api/client';
import { AuthLayout, type AuthFeature } from '@/components/auth-layout';
import { PasswordStrengthMeter } from '@/components/password-strength';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OtpInput } from '@/components/ui/otp-input';
import { useAuth } from '@/hooks/use-auth';

const COLLEGE_EMAIL_DOMAIN = import.meta.env.VITE_COLLEGE_EMAIL_DOMAIN;
const RESEND_COOLDOWN_SECONDS = 60;

const FEATURES: AuthFeature[] = [
  { icon: ShieldCheck, label: 'College email verified' },
  { icon: EyeOff, label: 'Contact details stay private' },
  { icon: Wallet, label: 'Share your cab fare' },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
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
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreedToTerms) {
      setError('You must agree to the terms to continue.');
      return;
    }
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
    if (!/^[0-9]{6}$/.test(otp)) {
      setError('Enter the 6-digit code.');
      return;
    }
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

  function maskEmail(value: string) {
    const [name, domain] = value.split('@');
    if (!domain) return value;
    return `${name.slice(0, 1)}${'•'.repeat(Math.max(name.length - 1, 3))}@${domain}`;
  }

  return (
    <AuthLayout
      heading="Find your people. Share the ride."
      subheading="UniCab helps college students connect with peers from their campus travelling the same way."
      features={FEATURES}
    >
      <div className="mx-auto flex h-full w-full max-w-sm flex-col justify-center">
        <div className="flex items-center gap-2">
          <span className={`h-1.5 flex-1 rounded-full ${step === 'form' ? 'bg-transit' : 'bg-transit/30'}`} />
          <span className={`h-1.5 flex-1 rounded-full ${step === 'otp' ? 'bg-transit' : 'bg-line'}`} />
        </div>

        {step === 'form' ? (
          <>
            <h2 className="mt-4 font-heading text-2xl font-bold text-ink">Create your account</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Join UniCab with your college email
              {COLLEGE_EMAIL_DOMAIN ? ` (${COLLEGE_EMAIL_DOMAIN})` : ''}.
            </p>
            <form className="mt-6 flex flex-col gap-4" onSubmit={handleRegister}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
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
                <p className="text-xs text-muted-foreground">We'll use this email to verify your student account and match you with your campus.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone">Phone number</Label>
                <Input id="phone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                <p className="text-xs text-muted-foreground">Your number won't be shared until you connect with another student.</p>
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
                <PasswordStrengthMeter password={password} />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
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
              <div className="flex items-start gap-2">
                <Checkbox
                  id="agreedToTerms"
                  checked={agreedToTerms}
                  onCheckedChange={setAgreedToTerms}
                  className="mt-0.5"
                />
                <Label htmlFor="agreedToTerms" className="block leading-relaxed font-normal text-xs text-muted-foreground">
                  I agree to the{' '}
                  <Link to="/terms" className="font-medium text-transit hover:underline">
                    Terms of Use
                  </Link>{' '}
                  and{' '}
                  <Link to="/privacy" className="font-medium text-transit hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </Label>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="w-full bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Creating account…' : 'Create account'}
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center pt-4 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-transit/10 text-transit">
              <Mail className="size-6" />
            </span>
            <h2 className="mt-4 font-heading text-2xl font-bold text-ink">Verify your college email</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We sent a 6-digit verification code to <span className="font-medium text-ink">{maskEmail(email)}</span>
            </p>
            <form className="mt-6 flex w-full flex-col items-center gap-4" onSubmit={handleVerify}>
              <OtpInput id="otp" value={otp} onChange={setOtp} disabled={isSubmitting} />
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="w-full bg-transit hover:bg-transit/90">
                {isSubmitting ? 'Verifying…' : 'Verify email'}
              </Button>
              <Button type="button" variant="ghost" onClick={handleResend} disabled={resendCooldown > 0}>
                {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
              </Button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">
              Verification helps keep UniCab limited to verified college students.
            </p>
          </div>
        )}

        {step === 'form' && (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-transit hover:underline">
              Sign in
            </Link>
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
