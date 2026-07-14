import { Link, useNavigate } from 'react-router-dom'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/hooks/use-auth'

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
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-6">
        <Link to="/" className="font-heading text-lg font-medium tracking-tight text-ink">
          Campus<span className="text-transit">CabShare</span>
        </Link>
        <nav className="hidden flex-1 items-center gap-1 text-sm font-medium text-muted-foreground sm:flex">
          <Link to="/" className="rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground">
            Home
          </Link>
          <Link to="/trips/search" className="rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground">
            Trips
          </Link>
          {user && (
            <Link to="/connections" className="rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground">
              Connections
            </Link>
          )}
        </nav>
        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="ml-auto flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 transition hover:border-transit/40 hover:bg-accent sm:ml-0">
              <Avatar className="size-7">
                <AvatarFallback className="bg-transit text-xs font-bold text-primary-foreground">
                  {user.firstName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="hidden text-sm font-medium sm:inline">{user.firstName}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem render={<Link to="/trips/search">Trips</Link>} />
              <DropdownMenuItem render={<Link to="/connections">Connections</Link>} />
              <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="ml-auto flex items-center gap-2 sm:ml-0">
            <Button variant="ghost" size="sm" render={<Link to="/login">Sign in</Link>} />
            <Button size="sm" className="bg-transit hover:bg-transit/90" render={<Link to="/register">Sign up</Link>} />
          </div>
        )}
      </div>
    </header>
  )
}
