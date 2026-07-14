import { Mail } from 'lucide-react'

import { LegalPage } from '@/components/legal-page'

const SUPPORT_EMAIL = 'support@campuscabshare.app'

export function SupportPage() {
  return (
    <LegalPage title="Contact support" updated="Jul 12, 2026">
      <p>
        Trouble verifying your email, a bad match, or something that doesn't look right — email us and we'll get
        back to you. CampusCabShare is run by students, not a college department, so replies may take a day or two.
      </p>

      <a
        href={`mailto:${SUPPORT_EMAIL}`}
        className="flex items-center gap-3 rounded-2xl bg-card p-5 ring-1 ring-line/60 transition hover:ring-transit/40"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-transit/10 text-transit">
          <Mail className="size-4" />
        </span>
        <div>
          <p className="font-heading font-medium text-ink">Email support</p>
          <p className="font-mono text-sm text-transit">{SUPPORT_EMAIL}</p>
        </div>
      </a>

      <div>
        <h2>Before you email</h2>
        <p className="mt-2">
          If you didn't get a verification code, check spam first, then use "Resend code" on the sign-up screen —
          codes expire after 5 minutes. If someone's misusing the app, tell us the trip or account involved so we
          can look into it.
        </p>
      </div>
    </LegalPage>
  )
}
