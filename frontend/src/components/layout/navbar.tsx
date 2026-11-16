import { Compass, Menu, PlusCircle, User, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';

import { getIncomingConnections } from '@/api/connections';
import { LogoMark } from '@/components/logo-mark';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Home', isAnchor: false },
  { to: '/trips/search', label: 'Find a ride', isAnchor: false },
  { to: '/#how-it-works', label: 'How it works', isAnchor: true },
  { to: '/faq', label: 'FAQ', isAnchor: false },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setPendingCount(0);
      return;
    }

    function refreshPending() {
      getIncomingConnections()
        .then((list) => setPendingCount(list.length))
        .catch(() => {
          // Best-effort badge refresh
        });
    }

    refreshPending();
    window.addEventListener('unicab:connections-updated', refreshPending);
    return () => window.removeEventListener('unicab:connections-updated', refreshPending);
  }, [user, location.pathname]);

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // Best-effort — even if the API call fails (network error), clear
      // local state so the user isn't stuck in a half-logged-in UI.
    }
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-platform/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:h-20 sm:px-6">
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
            <NavLink
              to="/connections"
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground',
                  isActive && 'font-semibold text-transit underline decoration-2 underline-offset-8'
                )
              }
            >
              <span>Connections</span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-transit px-1.5 py-0.2 text-[11px] font-bold text-white">
                  {pendingCount}
                </span>
              )}
            </NavLink>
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
                <span className="hidden rounded-full bg-info-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-navy-light md:inline">
                  @{user.email?.split('@')[1] ?? 'college'}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="border-b border-line px-2.5 py-2">
                  <p className="truncate text-xs font-semibold text-ink">{user.firstName}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">{user.email}</p>
                </div>
                <DropdownMenuItem render={<Link to="/trips/search?mode=search">Find a ride</Link>} />
                <DropdownMenuItem render={<Link to="/trips/search?mode=post">Post a trip</Link>} />
                <DropdownMenuItem render={<Link to="/connections">Connections</Link>} />
                <DropdownMenuItem render={<Link to="/profile">Profile</Link>} />
                <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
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
  );
}

export function MobileBottomNav() {
  const { user } = useAuth();
  const location = useLocation();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setPendingCount(0);
      return;
    }

    function refreshPending() {
      getIncomingConnections()
        .then((list) => setPendingCount(list.length))
        .catch(() => {});
    }

    refreshPending();
    window.addEventListener('unicab:connections-updated', refreshPending);
    return () => window.removeEventListener('unicab:connections-updated', refreshPending);
  }, [user, location.pathname]);

  if (!user) return null;

  const isTrips = location.pathname === '/trips/search';
  const modeParam = new URLSearchParams(location.search).get('mode');
  const isPostActive = isTrips && modeParam === 'post';
  const isSearchActive = isTrips && !isPostActive;
  const isConnectionsActive = location.pathname === '/connections';
  const isProfileActive = location.pathname === '/profile';

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
        <Link
          to="/trips/search?mode=search"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold transition',
            isSearchActive ? 'text-transit' : 'text-muted-foreground hover:text-ink'
          )}
        >
          <Compass className="size-4" />
          <span>Find Ride</span>
        </Link>

        <Link
          to="/trips/search?mode=post"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold transition',
            isPostActive ? 'text-transit' : 'text-muted-foreground hover:text-ink'
          )}
        >
          <PlusCircle className="size-4" />
          <span>Post Trip</span>
        </Link>

        <Link
          to="/connections"
          className={cn(
            'relative flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold transition',
            isConnectionsActive ? 'text-transit' : 'text-muted-foreground hover:text-ink'
          )}
        >
          <span className="relative">
            <Users className="size-4" />
            {pendingCount > 0 && (
              <span className="absolute -right-2.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-transit text-[10px] font-bold text-white">
                {pendingCount}
              </span>
            )}
          </span>
          <span>Requests</span>
        </Link>

        <Link
          to="/profile"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold transition',
            isProfileActive ? 'text-transit' : 'text-muted-foreground hover:text-ink'
          )}
        >
          <User className="size-4" />
          <span>Profile</span>
        </Link>
      </div>
    </nav>
  );
}
