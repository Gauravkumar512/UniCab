import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="border-t border-line bg-platform">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-heading font-medium text-ink">
            Campus<span className="text-transit">CabShare</span>
          </p>
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            Built by KIET students, for KIET students &middot; not affiliated with the college.
          </p>
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Product</p>
          <nav className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link to="/" className="hover:text-ink">Home</Link>
            <Link to="/trips/search" className="hover:text-ink">Find a trip</Link>
          </nav>
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Support</p>
          <nav className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link to="/support" className="hover:text-ink">Contact support</Link>
            <Link to="/terms" className="hover:text-ink">Terms of use</Link>
            <Link to="/privacy" className="hover:text-ink">Privacy policy</Link>
          </nav>
        </div>
      </div>
      <div className="border-t border-line px-6 py-4 text-center text-xs text-muted-foreground">
        &copy; 2026 CampusCabShare
      </div>
    </footer>
  )
}
