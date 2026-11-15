import { Link } from 'react-router-dom'

import { LegalPage } from '@/components/legal-page'

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="Jul 12, 2026">
      <p>
        This is a plain-language summary of what we collect and why. If anything here is unclear, ask us through{' '}
        <Link to="/support" className="text-transit hover:underline">Contact support</Link>.
      </p>

      <div>
        <h2>What we collect</h2>
        <p className="mt-2">
          Your name, college email, phone number, and password (stored as a hash, never in plain text) when you
          register. After that, the trips you post and the connection requests you send or receive.
        </p>
      </div>

      <div>
        <h2>Why we collect it</h2>
        <p className="mt-2">
          Your college email confirms you're a student and matches you with peers from your own college before you can post or connect. Your phone number is
          shared with a connection only after you both accept, so you can actually coordinate the ride. Trip details
          power search and matching — nothing more.
        </p>
      </div>

      <div>
        <h2>Who can see what</h2>
        <p className="mt-2">
          Search results show only a first name, route, and time — never your phone number or email. Your phone
          number is revealed to a connection only once both sides have accepted, and never before.
        </p>
      </div>

      <div>
        <h2>How long we keep it</h2>
        <p className="mt-2">
          A trip stops appearing in search once you mark it done or once its travel time passes. Accounts that never
          finish email verification are deleted automatically after 24 hours.
        </p>
      </div>

      <div>
        <h2>Third parties</h2>
        <p className="mt-2">
          We use an email provider (Resend, with Brevo as backup) only to deliver verification codes. We don't sell
          or share your data with advertisers, and we don't use it for anything beyond running the app.
        </p>
      </div>

      <div>
        <h2>Your choices</h2>
        <p className="mt-2">
          Want your account and data deleted? Ask through{' '}
          <Link to="/support" className="text-transit hover:underline">Contact support</Link> and we'll take care of
          it.
        </p>
      </div>
    </LegalPage>
  )
}
