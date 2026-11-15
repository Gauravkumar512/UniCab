import {
  ArrowRight,
  GraduationCap,
  HandCoins,
  Link2,
  Lock,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserSearch,
  Wallet,
  Waypoints,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';

const PROBLEMS = [
  {
    icon: Wallet,
    title: 'Going alone is expensive',
    body: 'Paying full fare for a cab to the station or airport burns a hole in your pocket.',
  },
  {
    icon: UserSearch,
    title: 'Hard to find a match',
    body: 'Spamming WhatsApp groups hoping someone is leaving at your exact time.',
  },
  {
    icon: ShieldAlert,
    title: 'Sharing your number',
    body: 'Giving out your personal contact details to strangers on public groups.',
  },
];

const STEPS = [
  { title: 'Search or post', body: 'Enter your destination and time, or post your own trip.' },
  { title: 'Find a match', body: 'See students heading the same way within a few hours of your time.' },
  { title: 'Send a request', body: 'Request to connect — your number stays hidden until they accept.' },
  { title: 'Share the ride', body: 'Once accepted, phone numbers are revealed. Meet up and split the fare.' },
];

const BENEFITS = [
  {
    icon: GraduationCap,
    title: 'Student community',
    body: 'Verified college emails ensure you only ride with fellow students from your campus.',
  },
  { icon: HandCoins, title: 'Share the fare', body: 'Split the ride cost instead of paying for a cab alone.' },
  { icon: Lock, title: 'Privacy first', body: 'Your phone number stays hidden until you both accept a request.' },
  { icon: Waypoints, title: 'Smart matching', body: 'Matches trips by nearby map radius and departure time.' },
];

const FAQS = [
  {
    question: 'Who can use UniCab?',
    answer:
      'Any college student with a verified institutional email (.edu, .ac.in, .edu.in). Every account is verified before it can post a trip or send a connection request, and you only match with peers from your own college.',
  },
  {
    question: 'How does ride matching work?',
    answer:
      'Search or pin your pickup and destination — we match trips from your college within your chosen radius (default 5 km) and a ±3 hour time window. Post a trip yourself if nothing matches — searches later will find you.',
  },
  {
    question: 'Can I edit or cancel a trip after posting it?',
    answer:
      "There's no edit or cancel yet — mark it done from \"Your trips\" once it's no longer needed. Trips also stop showing up in search on their own once the travel time has passed.",
  },
  {
    question: 'When does someone see my phone number?',
    answer:
      'Only after you both accept a connection request. Sending or receiving a request never shares contact details on its own.',
  },
  {
    question: 'Is UniCab officially affiliated with my college?',
    answer: "No. It's built by students, for the college student community, and isn't affiliated with or operated by any college administration.",
  },
];

export function HomePage() {
  const { user } = useAuth();

  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:py-24">
        <div>
          <p className="text-xs font-bold tracking-widest text-transit">RIDE TOGETHER. SPEND LESS.</p>
          <h1 className="mt-3 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Split the fare, <span className="text-transit">not the stress.</span>
          </h1>
          <p className="mt-5 max-w-md text-base text-muted-foreground">
            Find students from your college heading your way, connect around the same time, and share the cost of the ride.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <>
                <Button size="lg" className="gap-2 bg-transit hover:bg-transit/90" render={<Link to="/trips/search">Find a ride <ArrowRight className="size-4" /></Link>} />
                <Button size="lg" variant="outline" render={<Link to="/trips/search">Post a trip</Link>} />
              </>
            ) : (
              <>
                <Button size="lg" className="gap-2 bg-transit hover:bg-transit/90" render={<Link to="/register">Sign up <ArrowRight className="size-4" /></Link>} />
                <Button size="lg" variant="outline" render={<Link to="/login">Sign in</Link>} />
              </>
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-transit" /> College email verification
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="size-4 text-transit" /> Contact details stay private
            </span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-sm">
          <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
            <span className="inline-flex items-center gap-1 rounded-full bg-info-subtle px-2.5 py-1 text-xs font-semibold text-navy-light">
              <Star className="size-3 fill-current" /> Good match
            </span>
            <div className="mt-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <span className="size-3.5 shrink-0 rounded-full border-2 border-navy" />
                <span className="text-sm font-semibold text-ink">Campus Main Gate</span>
              </div>
              <div className="ml-1.5 h-3 w-px bg-line" />
              <div className="flex items-center gap-3">
                <span className="size-3.5 shrink-0 rounded-full bg-transit" />
                <span className="text-sm font-semibold text-ink">Railway Station</span>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2.5 border-t border-line pt-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                AS
              </span>
              <div>
                <p className="text-sm font-medium text-ink">Ananya Sharma</p>
                <p className="font-mono text-xs tabular-nums text-muted-foreground">6:45 PM &middot; Wed, Jul 15</p>
              </div>
            </div>
            <Button className="mt-4 w-full bg-navy text-white hover:bg-navy/90">Connect</Button>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-info-subtle/30 px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-heading text-3xl font-extrabold text-ink sm:text-4xl">Why is sharing a ride so hard?</h2>
          <p className="mt-3 text-muted-foreground">
            We've all been there. Trying to split a cab shouldn't be more stressful than the journey itself.
          </p>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl gap-6 sm:grid-cols-3">
          {PROBLEMS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl bg-card p-6 text-center shadow-sm ring-1 ring-line">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-info-subtle text-navy-light">
                <Icon className="size-5" />
              </span>
              <p className="mt-4 font-heading font-bold text-ink">{title}</p>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-14 text-center">
        <h2 className="font-heading text-2xl font-extrabold text-ink sm:text-3xl">How UniCab works</h2>
        <p className="mt-2 text-sm text-muted-foreground">Four simple steps to split your fare and save money.</p>

        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4 sm:gap-x-6 sm:gap-y-8">
          {STEPS.map((step, i) => (
            <div key={step.title} className="flex flex-col items-center">
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-full border-2 font-heading text-base font-bold',
                  i === 1 ? 'border-transit text-transit' : 'border-line text-ink'
                )}
              >
                {i + 1}
              </span>
              <p className="mt-3 font-heading text-sm font-bold text-ink">{step.title}</p>
              <p className="mt-1 text-xs text-muted-foreground sm:max-w-55">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-card px-6 py-16">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-8 text-left sm:grid-cols-4 sm:gap-8">
          {BENEFITS.map(({ icon: Icon, title, body }) => (
            <div key={title}>
              <Icon className="size-6 text-transit" />
              <p className="mt-3 font-heading text-base font-bold text-ink">{title}</p>
              <p className="mt-1.5 text-sm text-ink/70">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div aria-hidden className="pointer-events-none select-none rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
            <p className="font-heading text-lg font-bold text-ink">Find your ride</p>
            <div className="mt-4 flex flex-col gap-3">
              <div className="rounded-xl px-4 py-2.5 ring-1 ring-input">
                <span className="block text-xs font-medium text-muted-foreground">From</span>
                <p className="text-sm font-medium text-ink">Campus Main Gate</p>
              </div>
              <div className="rounded-xl px-4 py-2.5 ring-1 ring-input">
                <span className="block text-xs font-medium text-muted-foreground">To</span>
                <p className="text-sm font-medium text-ink">Railway Station</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl px-4 py-2.5 ring-1 ring-input">
                  <span className="block text-xs font-medium text-muted-foreground">Date</span>
                  <p className="text-sm font-medium text-ink">Today</p>
                </div>
                <div className="rounded-xl px-4 py-2.5 ring-1 ring-input">
                  <span className="block text-xs font-medium text-muted-foreground">Time</span>
                  <p className="text-sm font-medium text-ink">2:00 PM</p>
                </div>
              </div>
            </div>
            <Button className="mt-4 w-full bg-navy text-white hover:bg-navy/90" render={<Link to="/trips/search">Search rides</Link>} />
          </div>

          <div>
            <h2 className="font-heading text-3xl font-extrabold text-ink sm:text-4xl">Discover instant matches</h2>
            <p className="mt-3 text-muted-foreground">
              See students already heading your way, matched by route and time — no more scrolling through group chats.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              {[
                { name: 'Rahul Kumar', time: '2:15 PM' },
                { name: 'Sneha Jain', time: '2:30 PM' },
              ].map((r) => (
                <div key={r.name} className="flex items-center justify-between gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-line">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-info-subtle text-xs font-bold text-navy-light">
                      {r.name
                        .split(' ')
                        .map((p) => p[0])
                        .join('')}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-ink">{r.name}</p>
                      <p className="text-xs text-muted-foreground">Leaving at {r.time}</p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-transit">Request</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-4">
        <div className="rounded-3xl bg-navy px-6 py-16 text-center text-white sm:px-12">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white/10 text-transit">
            <ShieldCheck className="size-6" />
          </span>
          <h2 className="mt-6 font-heading text-3xl font-extrabold sm:text-4xl">Your privacy is our priority</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/70">
            No need to share personal numbers upfront. Connect and request directly within the app — your number is
            only revealed once you both accept.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-center">
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-medium">
              <Search className="size-4" /> Find
            </span>
            <ArrowRight className="hidden size-4 text-white/30 sm:block" />
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-medium">
              <Send className="size-4" /> Send
            </span>
            <ArrowRight className="hidden size-4 text-white/30 sm:block" />
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-medium">
              <ShieldCheck className="size-4" /> Accept
            </span>
            <ArrowRight className="hidden size-4 text-white/30 sm:block" />
            <span className="flex items-center justify-center gap-1.5 rounded-full bg-transit px-4 py-2 text-sm font-medium">
              <Link2 className="size-4" /> Connected
            </span>
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 px-6 py-20">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center font-heading text-3xl font-extrabold text-ink sm:text-4xl">Got questions?</h2>
          <Accordion className="mt-10 gap-4">
            {FAQS.map(({ question, answer }) => (
              <AccordionItem
                key={question}
                value={question}
                className="rounded-2xl bg-card px-5 shadow-md ring-1 ring-line/60 transition-shadow data-open:shadow-lg data-open:ring-transit/30 sm:px-6"
              >
                <AccordionTrigger className="font-heading">{question}</AccordionTrigger>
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

      <section className="border-t border-line bg-info-subtle/30 px-6 py-20 text-center">
        <h2 className="font-heading text-3xl font-extrabold text-ink sm:text-4xl">Ready to save on your next ride?</h2>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">
          Join college students already sharing rides and splitting fares.
        </p>
        <div className="mt-8">
          {user ? (
            <Button size="lg" className="bg-transit hover:bg-transit/90" render={<Link to="/trips/search">Find a ride</Link>} />
          ) : (
            <Button size="lg" className="bg-transit hover:bg-transit/90" render={<Link to="/register">Sign up with college email</Link>} />
          )}
        </div>
      </section>
    </>
  );
}
