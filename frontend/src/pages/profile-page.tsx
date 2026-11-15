import { CheckCircle2, KeyRound, Loader2, Lock, Mail, Phone, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { changePassword, updateProfile } from '@/api/auth';
import { ApiError } from '@/api/client';
import { PasswordStrengthMeter } from '@/components/password-strength';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';

export function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName);
      setPhone(user.phone ?? '');
    }
  }, [user]);

  const collegeDomain = user?.email.split('@')[1] ?? '';

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);

    const trimmedName = firstName.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setProfileError('First name cannot be empty.');
      return;
    }

    if (!/^\+?[0-9]{10,15}$/.test(trimmedPhone)) {
      setProfileError('Enter a valid 10–15 digit phone number.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await updateProfile({
        firstName: trimmedName,
        phone: trimmedPhone,
      });
      updateUser(updated);
      toast.success('Profile details updated.');
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : 'Could not update profile. Please try again.');
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError('New password must be different from your current password.');
      return;
    }

    setIsSavingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      setPasswordError(err instanceof ApiError ? err.message : 'Could not update password. Please try again.');
    } finally {
      setIsSavingPassword(false);
    }
  }

  const isProfileUnchanged =
    firstName.trim() === (user?.firstName ?? '') && phone.trim() === (user?.phone ?? '');

  return (
    <section className="mx-auto max-w-3xl px-6 py-12">
      <div className="flex flex-col gap-4 rounded-2xl bg-navy p-6 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 font-heading text-2xl font-extrabold text-white">
            {user?.firstName.charAt(0).toUpperCase() ?? 'U'}
          </span>
          <div>
            <h1 className="font-heading text-2xl font-extrabold">{user?.firstName}</h1>
            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-white/75">
              <Mail className="size-3.5 text-transit" /> {user?.email}
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
          <ShieldCheck className="size-3.5 text-transit" /> Verified ({collegeDomain})
        </span>
      </div>

      <div className="mt-8 grid gap-6">
        <div className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line sm:p-8">
          <div className="flex items-center gap-2.5 border-b border-line pb-4">
            <span className="flex size-9 items-center justify-center rounded-full bg-transit/10 text-transit">
              <UserIcon className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold text-ink">Personal & contact details</h2>
              <p className="text-xs text-muted-foreground">
                Update the name and phone number shared when you connect on a ride.
              </p>
            </div>
          </div>

          <form className="mt-5 flex flex-col gap-4" onSubmit={handleProfileSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profileEmail">College email</Label>
              <div className="relative">
                <Input
                  id="profileEmail"
                  type="email"
                  value={user?.email ?? ''}
                  disabled
                  className="bg-muted/60 pr-24 text-muted-foreground"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-xs font-medium text-transit">
                  <CheckCircle2 className="size-3.5" /> Verified
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Your college email verifies your campus identity and cannot be changed.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profileFirstName">First name</Label>
                <Input
                  id="profileFirstName"
                  required
                  maxLength={100}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Your first name"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="profilePhone" className="flex items-center gap-1.5">
                  <Phone className="size-3.5 text-muted-foreground" /> Phone number
                </Label>
                <Input
                  id="profilePhone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                />
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 shrink-0 text-transit" /> Your phone number stays private until you and a ride
              partner mutually accept a connection request.
            </p>

            {profileError && <p className="text-sm text-destructive">{profileError}</p>}

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                disabled={isSavingProfile || isProfileUnchanged}
                className="bg-transit hover:bg-transit/90"
              >
                {isSavingProfile && <Loader2 className="size-3.5 animate-spin" />}
                {isSavingProfile ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          </form>
        </div>

        <div className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line sm:p-8">
          <div className="flex items-center gap-2.5 border-b border-line pb-4">
            <span className="flex size-9 items-center justify-center rounded-full bg-transit/10 text-transit">
              <KeyRound className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold text-ink">Change password</h2>
              <p className="text-xs text-muted-foreground">
                Updating your password will sign out any other active sessions on other devices.
              </p>
            </div>
          </div>

          <form className="mt-5 flex flex-col gap-4" onSubmit={handlePasswordSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="currentPassword">Current password</Label>
              <Input
                id="currentPassword"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
                <PasswordStrengthMeter password={newPassword} />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="confirmNewPassword">Confirm new password</Label>
                  {confirmPassword && (
                    <span
                      className={
                        confirmPassword === newPassword
                          ? 'text-xs font-medium text-transit'
                          : 'text-xs font-medium text-destructive'
                      }
                    >
                      {confirmPassword === newPassword ? 'Match ✓' : 'No match'}
                    </span>
                  )}
                </div>
                <Input
                  id="confirmNewPassword"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                />
              </div>
            </div>

            {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}

            <div className="flex justify-end pt-1">
              <Button type="submit" disabled={isSavingPassword} className="bg-navy text-white hover:bg-navy/90">
                {isSavingPassword && <Loader2 className="size-3.5 animate-spin" />}
                {isSavingPassword ? 'Updating…' : 'Update password'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
