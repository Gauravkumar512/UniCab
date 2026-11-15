import { Link } from 'react-router-dom'

import { LegalPage } from '@/components/legal-page'

export function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="Jul 12, 2026">
      <p>
        UniCab is a matching tool for college students to find peers from their campus and split a cab. We don't book,
        dispatch, or pay for any ride — we just help you find a fellow student heading the same way at the same time.
      </p>

      <div>
        <h2>Who can use it</h2>
        <p className="mt-2">
          You need a verifiable college email to register. Accounts are meant for currently enrolled students —
          don't register with an email that isn't yours, and don't create more than one account.
        </p>
      </div>

      <div>
        <h2>Your account</h2>
        <p className="mt-2">
          Keep your password to yourself. You're responsible for anything posted from your account, so tell us
          straight away if you think someone else has access to it.
        </p>
      </div>

      <div>
        <h2>Posting and connecting</h2>
        <p className="mt-2">
          Post trips you actually intend to take. Trip details you post are visible to other verified students
          searching that route and time — your phone number isn't, until you accept a connection request from
          someone (or they accept yours). Use contact details shared this way only to coordinate the ride.
        </p>
      </div>

      <div>
        <h2>Acceptable use</h2>
        <p className="mt-2">
          No fake trips, no harassment, no using the app to contact people outside of coordinating a shared ride.
          Report anything that crosses a line through <Link to="/support" className="text-transit hover:underline">Contact support</Link>.
        </p>
      </div>

      <div>
        <h2>No liability for the ride itself</h2>
        <p className="mt-2">
          We verify college email addresses — we don't vet drivers, cabs, or the other student beyond that. Riding
          with someone you matched with is between the two of you; use your own judgment, same as you would meeting
          anyone else you don't already know well.
        </p>
      </div>

      <div>
        <h2>Changes</h2>
        <p className="mt-2">
          We may update these terms as the app changes. If you keep using UniCab after a change, that counts
          as accepting it.
        </p>
      </div>

      <div>
        <h2>Questions</h2>
        <p className="mt-2">
          Reach out any time through <Link to="/support" className="text-transit hover:underline">Contact support</Link>.
        </p>
      </div>
    </LegalPage>
  )
}
