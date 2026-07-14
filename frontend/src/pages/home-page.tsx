import { HandCoins, MapPinned, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

import { RouteLine } from '@/components/trip-stub';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';

const WHY_US = [
  {
    icon: Users,
    title: 'Only KIET students',
    body: 'Every account is verified against a college email, so the person you connect with is a classmate, not a stranger off the internet.',
  },
  {
    icon: HandCoins,
    title: 'Split the fare',
    body: 'Match with someone already heading your way and share the ride cost instead of paying for a cab alone.',
  },
  {
    icon: ShieldCheck,
    title: 'You choose who to share with',
    body: 'Contact details stay hidden until both sides accept a request — no phone number goes out without your say.',
  },
  {
    icon: MapPinned,
    title: 'Built around real routes',
    body: 'Search by route and time window, not a generic feed — see only trips that actually match where and when you’re going.',
  },
];

const FAQS = [
  {
    question: 'Who can post or search for trips?',
    answer:
      'Only students with a verified KIET college email. Every account goes through email verification before it can post a trip or send a connection request.',
  },
  {
    question: 'When does the other person see my phone number?',
    answer:
      'Only after you both agree. Sending or receiving a connection request never shares contact details — that happens only once the trip owner accepts the request, and only between those two people.',
  },
  {
    question: 'How far ahead can I post a trip?',
    answer:
      'Anywhere from right now through six days out. Trips further out than that aren’t accepted yet, since plans that far ahead change too often to be useful.',
  },
  {
    question: 'What counts as a match?',
    answer:
      'Same route, and a departure time within three hours of what you searched for. Post a trip yourself if nothing matches — searches later will find you.',
  },
  {
    question: 'What happens once a trip is done?',
    answer:
      'Mark it done from "Your trips" once the ride happens, or leave it — trips stop showing up in search on their own once the travel time has passed.',
  },
  {
    question: 'Is CampusCabShare run by KIET?',
    answer: 'No. It’s built by students, for students, and isn’t affiliated with or endorsed by the college.',
  },
];

export function HomePage() {
  const { user } = useAuth();

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:py-28">
        <div>
          <h1 className="font-heading text-4xl font-medium leading-tight tracking-tight text-ink sm:text-5xl">
            Split the fare, <span className="text-transit">not the stress.</span>
          </h1>
          <p className="mt-5 max-w-md text-base text-muted-foreground">
            CampusCabShare matches KIET students heading to the same place at the same time. Post your trip, find a
            match, share a cab.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <Button
                size="lg"
                className="bg-transit hover:bg-transit/90"
                render={<Link to="/trips/search">Find a trip</Link>}
              />
            ) : (
              <>
                <Button
                  size="lg"
                  className="bg-transit hover:bg-transit/90"
                  render={<Link to="/register">Sign up</Link>}
                />
                <Button size="lg" variant="outline" render={<Link to="/login">Sign in</Link>} />
              </>
            )}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-sm rotate-1 sm:rotate-2">
          <div className="relative flex flex-col overflow-hidden rounded-2xl bg-stub ring-1 ring-line/70">
            <div className="flex flex-col gap-3 p-5">
              <span className="w-fit rounded-full bg-transit/10 px-2.5 py-1 text-xs font-medium text-transit">
                Seat available
              </span>
              <RouteLine from="Campus Main Gate" to="Railway Station" />
              <p className="flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-2xl font-medium text-ink">6:45 PM</span>
                <span className="text-xs text-muted-foreground">Wed, Jul 15</span>
              </p>
            </div>
            <div className="relative flex items-center justify-between border-t border-dashed border-line px-5 py-3">
              <span className="absolute left-0 top-0 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-platform" />
              <span className="absolute right-0 top-0 size-5 translate-x-1/2 -translate-y-1/2 rounded-full bg-platform" />
              <p className="text-sm text-muted-foreground">Posted by Ananya S.</p>
              <span className="rounded-md bg-transit px-3 py-1.5 text-xs font-medium text-primary-foreground">
                Connect
              </span>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">A trip stub, exactly as it looks in search.</p>
        </div>
      </section>

      <section className="border-y border-line bg-stub/40 px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center font-heading text-2xl font-medium text-ink">Why students use it</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_US.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-line/60">
                <span className="flex size-9 items-center justify-center rounded-lg bg-transit/10 text-transit">
                  <Icon className="size-5" />
                </span>
                <p className="font-heading font-medium text-ink">{title}</p>
                <p className="text-sm text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-center font-heading text-2xl font-medium text-ink">How it works</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-line p-5">
            <p className="font-heading font-medium text-ink">Post or search</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Post your own trip, or search a route and time to see who else is already going.
            </p>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <p className="font-heading font-medium text-ink">Send a request</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Found a match within a few hours of your time? Send a connection request.
            </p>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <p className="font-heading font-medium text-ink">Accept and share contact</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Once they accept, phone numbers are revealed to both sides &mdash; sort out the ride from there.
            </p>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-stub/40 px-6 py-16">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center font-heading text-2xl font-medium text-ink">Questions students ask</h2>
          <Accordion className="mt-10 gap-3">
            {FAQS.map(({ question, answer }) => (
              <AccordionItem
                key={question}
                value={question}
                className="rounded-2xl bg-card px-5 ring-1 ring-line/60 transition-colors data-open:ring-transit/30 sm:px-6"
              >
                <AccordionTrigger className="font-heading">{question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </>
  );
}
