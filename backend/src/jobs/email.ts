import { Resend } from 'resend';

import { env } from '../config/env';
import type { OtpEmailJob } from './queue';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

function renderOtpEmail(job: OtpEmailJob): { subject: string; html: string; text: string } {
  const isResetPassword = job.purpose === 'reset-password';
  const firstName = escapeHtml(job.firstName);
  const heading = isResetPassword ? 'Reset your password' : 'Verify your email';
  const intro = isResetPassword
    ? `Hi ${firstName}, use the code below to reset your password.`
    : `Hi ${firstName}, use the code below to finish setting up your account.`;
  const disclaimer = isResetPassword
    ? "Didn't request this? You can safely ignore this email — your password will stay the same."
    : "Didn't request this? You can safely ignore this email — your account is still secure.";
  const subject = isResetPassword ? 'CampusCabShare password reset code' : 'CampusCabShare verification code';

  const otpDigits = job.otp
    .split('')
    .map(
      (digit) =>
        `<span style="display:inline-block;width:30px;height:38px;line-height:38px;margin:0 3px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-size:19px;font-weight:700;color:#065f46;">${digit}</span>`
    )
    .join('');

  const html = `
<div style="background:#f4f4f5;padding:32px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:420px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px 20px;border:1px solid #e4e4e7;">
    <p style="margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:.04em;color:#059669;text-transform:uppercase;">CampusCabShare</p>
    <h1 style="margin:0 0 16px;font-size:20px;color:#18181b;">${heading}</h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#3f3f46;">${intro}</p>
    <div style="text-align:center;margin:0 0 20px;white-space:nowrap;">${otpDigits}</div>
    <p style="margin:0 0 4px;font-size:14px;color:#71717a;">This code expires in <strong>5 minutes</strong>.</p>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#a1a1aa;">${disclaimer}</p>
  </div>
</div>`.trim();

  const text = `Hi ${job.firstName},\n\nYour ${subject} is ${job.otp}. It expires in 5 minutes.\n\n${disclaimer}`;

  return { subject, html, text };
}

async function sendViaResend(job: OtpEmailJob): Promise<void> {
  if (!resend) {
    throw new Error('RESEND_API_KEY not configured');
  }

  const { subject, html, text } = renderOtpEmail(job);
  const result = await resend.emails.send({
    from: `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM_ADDRESS}>`,
    to: job.email,
    subject,
    html,
    text,
  });

  if (result.error) {
    throw new Error(`Resend error: ${result.error.name} — ${result.error.message}`);
  }
}

async function sendViaBrevo(job: OtpEmailJob): Promise<void> {
  if (!env.BREVO_API_KEY) {
    throw new Error('BREVO_API_KEY not configured');
  }

  const { subject, html, text } = renderOtpEmail(job);
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: env.EMAIL_FROM_NAME, email: env.EMAIL_FROM_ADDRESS },
      to: [{ email: job.email, name: job.firstName }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!res.ok) {
    throw new Error(`Brevo error: ${res.status} — ${await res.text()}`);
  }
}

// Provider-abstraction list: try Resend first, and on ANY failure (quota,
// outage, misconfiguration) fall through to Brevo rather than trying to
// special-case "quota error" vs other error types — a Resend outage should
// trigger fallback just as much as a quota error would. Only throws (and
// so fails the BullMQ job) if every configured provider fails, or if
// neither is configured at all.
export async function sendOtpEmail(job: OtpEmailJob): Promise<void> {
  const errors: string[] = [];

  if (resend) {
    try {
      await sendViaResend(job);
      return;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (env.BREVO_API_KEY) {
    try {
      await sendViaBrevo(job);
      return;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (errors.length === 0) {
    throw new Error('No email provider configured (RESEND_API_KEY / BREVO_API_KEY both missing)');
  }

  throw new Error(`All email providers failed: ${errors.join(' | ')}`);
}
