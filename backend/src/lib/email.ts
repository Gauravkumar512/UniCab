import { Resend } from 'resend';

import { env } from '../config/env';
import type { OtpEmailJob } from './queue';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

function renderOtpEmail(job: OtpEmailJob): { subject: string; html: string } {
  return {
    subject: 'Your Campus Cab-Share verification code',
    html: `<p>Hi ${job.firstName},</p><p>Your verification code is <strong>${job.otp}</strong>. It expires in 5 minutes.</p>`,
  };
}

async function sendViaResend(job: OtpEmailJob): Promise<void> {
  if (!resend) {
    throw new Error('RESEND_API_KEY not configured');
  }

  const { subject, html } = renderOtpEmail(job);
  const result = await resend.emails.send({
    from: `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM_ADDRESS}>`,
    to: job.email,
    subject,
    html,
  });

  if (result.error) {
    throw new Error(`Resend error: ${result.error.name} — ${result.error.message}`);
  }
}

async function sendViaBrevo(job: OtpEmailJob): Promise<void> {
  if (!env.BREVO_API_KEY) {
    throw new Error('BREVO_API_KEY not configured');
  }

  const { subject, html } = renderOtpEmail(job);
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
