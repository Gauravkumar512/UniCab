import {
  ArrowRight,
  CheckCircle2,
  HandCoins,
  Link2,
  Lock,
  MapPin,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserSearch,
  Wallet,
  Waypoints,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';

const PROBLEMS = [
  {
    icon: Wallet,
    title: 'Going alone is expensive',
    body: 'Paying ₹500–₹1,200 alone for a cab to the railway station or airport burns through a student budget.',
  },
  {
    icon: UserSearch,
    title: 'Lost in noisy WhatsApp groups',
    body: 'Messages get buried in 500-member campus groups, and nobody knows who is leaving near their gate or hostel.',
  },
  {
    icon: ShieldAlert,
    title: 'Publicly posting your phone number',
    body: 'Dropping your personal mobile number in public chats exposes your contact details to strangers.',
  },
];

const STEPS = [
  {
    step: '01',
    icon: MapPin,
    title: 'Pin or search your route',
    body: 'Search any station, airport, or sector — or drop an exact pin on the map with your departure time.',
    tag: 'OpenStreetMap pin',
  },
  {
    step: '02',
    icon: Waypoints,
    title: 'Match within 2–10 km',
    body: 'See verified students from your own college leaving within ±3 hours and your chosen map radius.',
    tag: 'Same-college only',
  },
  {
    step: '03',
    icon: Lock,
    title: 'Request privately',
    body: 'Send a 1-tap request. Your phone number stays completely hidden until the other student accepts.',
    tag: 'Mutual consent',
  },
  {
    step: '04',
    icon: HandCoins,
    title: 'Coordinate & split fare',
    body: 'Once accepted, jump straight to WhatsApp or a call, share the cab, and cut your fare by 50–75%.',
    tag: '1-tap WhatsApp',
  },
];

const POPULAR_ROUTES = [
  { label: 'Campus → Railway Station', from: 'Campus Main Gate', to: 'Railway Station' },
  { label: 'Campus → Metro Station', from: 'Campus Main Gate', to: 'Metro Station' },
  { label: 'Campus → Airport', from: 'Campus Main Gate', to: 'Airport Terminal' },
  { label: 'Station → Campus', from: 'Railway Station', to: 'Campus Main Gate' },
] as const;

const FAQS = [
  {
    question: 'Who can use UniCab?',
    answer:
      'Any college student with a verified institutional email (.edu, .ac.in, .edu.in). Every account is verified via OTP before it can post a trip or send a connection request, and you only match with peers from your own college domain.',
  },
  {
    question: 'How does map radius matching work?',
    answer:
      'Search a place name or drop a pin on the interactive map — we match active trips from your college within your chosen radius (2 km, 5 km, or 10 km) and a ±3 hour time window. If nobody has posted yet, you can post your searched route in 1 tap.',
  },
  {
    question: 'Can I mark a trip done once my ride is complete?',
    answer:
      'Yes! Open "My trips" on the Rides page and tap "Mark done" anytime. Trips also expire automatically once their scheduled departure time passes.',
  },
  {
    question: 'When does someone see my phone number?',
    answer:
      'Only after the trip owner accepts your connection request. Once accepted, both students can reveal each other’s number and jump straight to WhatsApp or a phone call.',
  },
  {
    question: 'Is UniCab officially affiliated with my college?',
    answer:
      "No. It's an independent platform built by students, for the college student community, and isn't affiliated with or operated by any college administration.",
  },
];

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [quickFrom, setQuickFrom] = useState('Campus Main Gate');
  const [quickTo, setQuickTo] = useState('Railway Station');

  function handleQuickRouteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({
      mode: 'search',
      from: quickFrom.trim() || 'Campus Main Gate',
      to: quickTo.trim() || 'Railway Station',
    });
    navigate(`/trips/search?${params.toString()}`);
  }

  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-12 lg:py-24">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-transit/10 px-3 py-1 text-xs font-bold tracking-wide text-transit">
            <Sparkles className="size-3.5" /> VERIFIED CAMPUS RIDE SHARING
          </span>
          <h1 className="mt-4 font-heading text-4xl font-extrabold leading-[1.06] tracking-tight text-ink sm:text-6xl">
            Split the cab fare, <span className="text-transit">not the stress.</span>
          </h1>
          <p className="mt-4 max-w-lg text-base text-muted-foreground sm:mt-5 sm:text-lg">
            Match with students from your own college heading to the same station, airport, or sector around your time — without spamming group chats.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
            {user ? (
              <>
                <Button
                  size="lg"
                  className="w-full gap-2 bg-transit hover:bg-transit/90 sm:w-auto"
                  render={<Link to="/trips/search?mode=search">Find a ride <ArrowRight className="size-4" /></Link>}
                />
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto"
                  render={<Link to="/trips/search?mode=post">Post a trip</Link>}
                />
              </>
            ) : (
              <>
                <Button
                  size="lg"
                  className="w-full gap-2 bg-transit hover:bg-transit/90 sm:w-auto"
                  render={<Link to="/register">Sign up with college email <ArrowRight className="size-4" /></Link>}
                />
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto"
                  render={<Link to="/login">Sign in</Link>}
                />
              </>
            )}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-5 text-xs font-medium text-muted-foreground sm:mt-8 sm:text-sm">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-transit" /> Same-college isolation
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4 text-transit" /> 2–10 km map pin match
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="size-4 text-transit" /> Number hidden until accepted
            </span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          <div className="rounded-2xl bg-card p-5 shadow-md ring-1 ring-line sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-transit/10 px-2.5 py-1 text-xs font-semibold text-transit">
                <MapPin className="size-3" /> 0.6 km from your pin
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-info-subtle px-2.5 py-1 text-xs font-semibold text-navy-light">
                Save ~60% fare
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <span className="size-3.5 shrink-0 rounded-full border-2 border-navy" />
                <div>
                  <p className="text-sm font-bold text-ink">Campus Main Gate</p>
                  <p className="text-xs text-muted-foreground">Pinned pickup &middot; 5 km radius</p>
                </div>
              </div>
              <div className="ml-1.5 h-3.5 w-px border-l border-dashed border-line" />
              <div className="flex items-center gap-3">
                <span className="size-3.5 shrink-0 rounded-full bg-transit" />
                <div>
                  <p className="text-sm font-bold text-ink">Railway Station Junction</p>
                  <p className="text-xs text-muted-foreground">Drop-off &middot; Exact terminal match</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2.5 border-t border-line pt-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                  AS
                </span>
                <div>
                  <p className="flex items-center gap-1 text-sm font-semibold text-ink">
                    Ananya Sharma
                    <CheckCircle2 className="size-3.5 text-transit" />
                  </p>
                  <p className="font-mono text-xs tabular-nums text-muted-foreground">6:45 PM &middot; Today</p>
                </div>
              </div>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                Same college
              </span>
            </div>

            <Button
              className="mt-4 w-full bg-navy text-white hover:bg-navy/90"
              render={<Link to={user ? '/trips/search?mode=search' : '/register'}>Connect to share cab</Link>}
            />
          </div>

          <div className="mx-3 -mt-2 flex items-center justify-between rounded-b-2xl border border-t-0 border-line bg-card/70 px-4 py-2.5 text-xs text-muted-foreground shadow-xs">
            <span>+ 2 more peers leaving within &plusmn;3 hours</span>
            <span className="font-semibold text-transit">2 / 5 / 10 km</span>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-info-subtle/30 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-heading text-2xl font-extrabold text-ink sm:text-4xl">Why is sharing a campus cab so messy?</h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            We've all been there before exams or holidays. Splitting a ride shouldn't be harder than the journey itself.
          </p>
        </div>
        <div className="mx-auto mt-8 grid max-w-5xl gap-4 sm:mt-10 sm:grid-cols-3 sm:gap-6">
          {PROBLEMS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl bg-card p-5 text-center shadow-xs ring-1 ring-line sm:p-6">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-info-subtle text-navy-light">
                <Icon className="size-5" />
              </span>
              <p className="mt-4 font-heading font-bold text-ink">{title}</p>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-transit">SIMPLE 4-STEP FLOW</span>
          <h2 className="mt-2 font-heading text-2xl font-extrabold text-ink sm:text-4xl">How UniCab works</h2>
          <p className="mt-2.5 text-sm text-muted-foreground sm:text-base">
            From pinning your route to splitting the fare on WhatsApp — built for college students.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {STEPS.map(({ step, icon: Icon, title, body, tag }) => (
            <div
              key={step}
              className="group relative flex flex-col justify-between rounded-2xl bg-card p-5 shadow-xs ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md hover:ring-transit/40 sm:p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-transit/10 text-transit">
                    <Icon className="size-5" />
                  </span>
                  <span className="font-mono text-xs font-bold tracking-wider text-muted-foreground">
                    STEP {step}
                  </span>
                </div>
                <p className="mt-4 font-heading text-base font-bold text-ink">{title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
              <div className="mt-4 border-t border-line/70 pt-3">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-navy-light">
                  <CheckCircle2 className="size-3.5 text-transit" /> {tag}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line/70 bg-info-subtle/20 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-12">
          <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="font-heading text-lg font-bold text-ink">Try a quick route search</p>
              <span className="rounded-full bg-transit/10 px-2.5 py-0.5 text-xs font-semibold text-transit">
                Interactive
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick a popular student route or type your own to jump straight into matching rides.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {POPULAR_ROUTES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setQuickFrom(preset.from);
                    setQuickTo(preset.to);
                  }}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-xs font-medium transition',
                    quickFrom === preset.from && quickTo === preset.to
                      ? 'bg-transit text-white'
                      : 'bg-accent text-ink hover:bg-transit/15 hover:text-transit'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleQuickRouteSubmit} className="mt-4 flex flex-col gap-3">
              <div className="rounded-xl px-4 py-2.5 ring-1 ring-input focus-within:ring-2 focus-within:ring-transit">
                <label htmlFor="quick-from" className="block text-xs font-medium text-muted-foreground">
                  From
                </label>
                <input
                  id="quick-from"
                  type="text"
                  value={quickFrom}
                  onChange={(e) => setQuickFrom(e.target.value)}
                  placeholder="e.g. Campus Main Gate"
                  className="mt-0.5 w-full bg-transparent text-sm font-semibold text-ink focus:outline-none"
                />
              </div>
              <div className="rounded-xl px-4 py-2.5 ring-1 ring-input focus-within:ring-2 focus-within:ring-transit">
                <label htmlFor="quick-to" className="block text-xs font-medium text-muted-foreground">
                  To
                </label>
                <input
                  id="quick-to"
                  type="text"
                  value={quickTo}
                  onChange={(e) => setQuickTo(e.target.value)}
                  placeholder="e.g. Railway Station or Airport"
                  className="mt-0.5 w-full bg-transparent text-sm font-semibold text-ink focus:outline-none"
                />
              </div>
              <Button type="submit" className="mt-1 w-full gap-2 bg-navy text-white hover:bg-navy/90">
                <Search className="size-4" /> Search rides for this route
              </Button>
            </form>
          </div>

          <div>
            <h2 className="font-heading text-2xl font-extrabold text-ink sm:text-4xl">Discover instant matches</h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              See students from your college already heading your way, matched by map pin radius and departure window — no more scrolling through group chats.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              {[
                { name: 'Rahul Kumar', time: '2:15 PM', dist: '0.4 km from pickup' },
                { name: 'Sneha Jain', time: '2:30 PM', dist: '1.1 km from pickup' },
              ].map((r) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-line"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-info-subtle text-xs font-bold text-navy-light">
                      {r.name
                        .split(' ')
                        .map((p) => p[0])
                        .join('')}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{r.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Leaving at {r.time} &middot; <span className="text-transit">{r.dist}</span>
                      </p>
                    </div>
                  </div>
                  <Link
                    to={user ? '/trips/search?mode=search' : '/register'}
                    className="rounded-lg bg-transit/10 px-3 py-1.5 text-xs font-semibold text-transit transition hover:bg-transit hover:text-white"
                  >
                    Connect
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14 pb-4 sm:px-6 sm:pt-20">
        <div className="rounded-3xl bg-navy px-5 py-12 text-center text-white sm:px-12 sm:py-16">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white/10 text-transit">
            <ShieldCheck className="size-6" />
          </span>
          <h2 className="mt-5 font-heading text-2xl font-extrabold sm:mt-6 sm:text-4xl">Your privacy is our priority</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/75 sm:text-base">
            No need to post personal numbers on public groups. Request inside the app — your contact and 1-tap WhatsApp link unlock only after both of you accept.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:mt-10 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-3">
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-medium sm:text-sm">
              <Search className="size-4" /> Pin route
            </span>
            <ArrowRight className="hidden size-4 text-white/30 sm:block" />
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-medium sm:text-sm">
              <Send className="size-4" /> Request
            </span>
            <ArrowRight className="hidden size-4 text-white/30 sm:block" />
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-medium sm:text-sm">
              <ShieldCheck className="size-4" /> Mutual accept
            </span>
            <ArrowRight className="hidden size-4 text-white/30 sm:block" />
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-transit px-4 py-2 text-xs font-medium sm:text-sm">
              <Link2 className="size-4" /> WhatsApp / Call
            </span>
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center font-heading text-2xl font-extrabold text-ink sm:text-4xl">Got questions?</h2>
          <Accordion className="mt-8 gap-3 sm:mt-10 sm:gap-4">
            {FAQS.map(({ question, answer }) => (
              <AccordionItem
                key={question}
                value={question}
                className="rounded-2xl bg-card px-5 shadow-xs ring-1 ring-line/60 transition-shadow data-open:shadow-md data-open:ring-transit/30 sm:px-6"
              >
                <AccordionTrigger className="font-heading text-left">{question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <div className="mt-8 text-center">
            <Link to="/faq" className="inline-flex items-center gap-1.5 text-sm font-semibold text-transit hover:underline">
              View all FAQs <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-info-subtle/30 px-4 py-14 text-center sm:px-6 sm:py-20">
        <h2 className="font-heading text-2xl font-extrabold text-ink sm:text-4xl">Ready to save on your next ride?</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground sm:text-base">
          Join students from your college already sharing cabs and splitting fares.
        </p>
        <div className="mt-7 sm:mt-8">
          {user ? (
            <Button size="lg" className="bg-transit hover:bg-transit/90" render={<Link to="/trips/search?mode=search">Find a ride</Link>} />
          ) : (
            <Button size="lg" className="bg-transit hover:bg-transit/90" render={<Link to="/register">Sign up with college email</Link>} />
          )}
        </div>
      </section>
    </>
  );
}
