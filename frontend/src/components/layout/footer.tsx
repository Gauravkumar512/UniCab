import { Link } from 'react-router-dom'

import { LogoMark } from '@/components/logo-mark'

export function Footer() {
  return (
    <footer className="border-t border-line bg-platform">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-6 py-12 sm:grid-cols-[1.4fr_1fr_1fr_1fr] sm:gap-8">
        <div className="col-span-2 sm:col-span-1">
          <p className="flex items-center gap-2 font-heading font-extrabold text-navy">
            <LogoMark />
            Uni<span className="text-transit">Cab</span>
          </p>
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            Making campus commutes affordable, social, and safe.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product</p>
          <nav className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link to="/trips/search?mode=search" className="hover:text-navy">Find a ride</Link>
            <Link to="/trips/search?mode=post" className="hover:text-navy">Post a trip</Link>
            <Link to="/#how-it-works" className="hover:text-navy">How it works</Link>
          </nav>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Support</p>
          <nav className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link to="/support" className="hover:text-navy">Contact us</Link>
            <Link to="/faq" className="hover:text-navy">FAQ</Link>
          </nav>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Legal</p>
          <nav className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link to="/terms" className="hover:text-navy">Terms of use</Link>
            <Link to="/privacy" className="hover:text-navy">Privacy policy</Link>
          </nav>
        </div>
      </div>
      <div className="border-t border-line px-6 py-4 text-center text-xs text-muted-foreground">
        &copy; 2026 UniCab. Built by students, for students. &middot; An independent student platform not officially affiliated with any college or university.
      </div>
    </footer>
  )
}
