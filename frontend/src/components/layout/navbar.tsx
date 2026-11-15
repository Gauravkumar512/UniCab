import { Menu } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LogoMark } from '@/components/logo-mark'
import { useAuth } from '@/hooks/use-auth'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { to: '/', label: 'Home', isAnchor: false },
  { to: '/trips/search', label: 'Find a ride', isAnchor: false },
  { to: '/#how-it-works', label: 'How it works', isAnchor: true },
  { to: '/faq', label: 'FAQ', isAnchor: false },
]

export function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await logout()
    } catch {
      // Best-effort — even if the API call fails (network error), clear
      // local state so the user isn't stuck in a half-logged-in UI.
    }
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-platform/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center gap-8 px-6">
        <Link to="/" className="flex items-center gap-2 font-heading text-lg font-extrabold tracking-tight text-navy">
          <LogoMark />
          Uni<span className="text-transit">Cab</span>
        </Link>
        <nav className="hidden flex-1 items-center justify-center gap-1 text-sm font-medium text-muted-foreground lg:flex">
          {NAV_LINKS.map((link) =>
            link.isAnchor ? (
              <Link key={link.label} to={link.to} className="rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground">
                {link.label}
              </Link>
            ) : (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground',
                    isActive && 'font-semibold text-transit underline decoration-2 underline-offset-8'
                  )
                }
              >
                {link.label}
              </NavLink>
            )
          )}
          {user && (
            <Link to="/connections" className="rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground">
              Connections
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 transition hover:border-transit/40 hover:bg-accent">
                <Avatar className="size-7">
                  <AvatarFallback className="bg-navy text-xs font-bold text-white">
                    {user.firstName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-sm font-medium sm:inline">{user.firstName}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem render={<Link to="/trips/search">Trips</Link>} />
                <DropdownMenuItem render={<Link to="/connections">Connections</Link>} />
                <DropdownMenuItem render={<Link to="/profile">Profile</Link>} />
                <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button variant="ghost" size="sm" className="text-transit hover:bg-transit/5 hover:text-transit" render={<Link to="/login">Sign in</Link>} />
              <Button size="sm" className="bg-transit hover:bg-transit/90" render={<Link to="/register">Sign up</Link>} />
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Open menu"
              className="flex size-9 items-center justify-center rounded-lg border border-line text-ink transition hover:bg-accent lg:hidden"
            >
              <Menu className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {NAV_LINKS.map((link) => (
                <DropdownMenuItem key={link.label} render={<Link to={link.to}>{link.label}</Link>} />
              ))}
              {user ? (
                <>
                  <DropdownMenuItem render={<Link to="/connections">Connections</Link>} />
                  <DropdownMenuItem render={<Link to="/profile">Profile</Link>} />
                  <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
                </>
              ) : (
                <>
                  <DropdownMenuItem render={<Link to="/login">Sign in</Link>} />
                  <DropdownMenuItem render={<Link to="/register">Sign up</Link>} />
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
