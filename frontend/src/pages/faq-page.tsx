import { ArrowRight, Info, LifeBuoy, MapPin, Rocket, Search as SearchIcon, ShieldCheck, User, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type CategoryKey = 'getting-started' | 'finding-rides' | 'posting-trips' | 'privacy-safety' | 'account';

const CATEGORIES: { key: CategoryKey; label: string; icon: LucideIcon }[] = [
  { key: 'getting-started', label: 'Getting started', icon: Rocket },
  { key: 'finding-rides', label: 'Finding rides', icon: SearchIcon },
  { key: 'posting-trips', label: 'Posting trips', icon: MapPin },
  { key: 'privacy-safety', label: 'Privacy & safety', icon: ShieldCheck },
  { key: 'account', label: 'Account', icon: User },
];

const FAQ_ITEMS: { category: CategoryKey; question: string; answer: string }[] = [
  {
    category: 'getting-started',
    question: 'Who can use UniCab?',
    answer:
      'Any college student with a verified institutional email (.edu, .ac.in, .edu.in). Every account is verified before it can post a trip or send a connection request, and rides are automatically matched within your own college community.',
  },
  {
    category: 'getting-started',
    question: 'Why do I need a college email?',
    answer:
      "It's how we confirm you're a verified college student and group you with peers from your own campus — the whole point of the app is that everyone you match with is a fellow student, not a stranger off the internet.",
  },
  {
    category: 'getting-started',
    question: 'How do I get started?',
    answer: 'Sign up with your college email, verify the code we send you, then post a trip or search for one by typing or pinning your route on the map.',
  },
  {
    category: 'finding-rides',
    question: 'How does ride matching work?',
    answer:
      'Search or drop a pin for your pickup and destination — UniCab finds trips from your college within your chosen radius (default 5 km) and a ±3 hour time window. Post a trip yourself if nothing matches — searches later will find you.',
  },
  {
    category: 'finding-rides',
    question: 'Can I see who posted a ride before connecting?',
    answer:
      "You'll see their first name, route, and travel time in search results. Their phone number stays hidden until you both accept a connection request.",
  },
  {
    category: 'finding-rides',
    question: 'Can I connect with someone without signing in?',
    answer: 'No — you need a verified account to search for rides or send a connection request.',
  },
  {
    category: 'posting-trips',
    question: 'How do I post a trip?',
    answer: 'From the Trips page, fill in your route and travel time and submit — it shows up immediately for other students searching that route.',
  },
  {
    category: 'posting-trips',
    question: 'How far in advance can I post?',
    answer: 'Anywhere from right now through six days out — plans further out than that change too often to be useful.',
  },
  {
    category: 'posting-trips',
    question: 'Can I edit or cancel a trip after posting it?',
    answer:
      'There\'s no edit or cancel yet — mark it done from "Your trips" once it\'s no longer needed. Trips also stop showing up in search on their own once the travel time has passed.',
  },
  {
    category: 'privacy-safety',
    question: 'When does someone see my phone number?',
    answer: 'Only after you both accept a connection request. Sending or receiving a request never shares contact details on its own.',
  },
  {
    category: 'privacy-safety',
    question: 'Is my phone number visible on my trip listing?',
    answer: 'No. Search results only ever show a first name, route, and time — never a phone number.',
  },
  {
    category: 'privacy-safety',
    question: 'What happens after a request is accepted?',
    answer: "Both sides can see each other's phone number so you can coordinate pickup and split the fare directly — the app doesn't handle payments.",
  },
  {
    category: 'privacy-safety',
    question: 'What should I do if I have a problem with another student?',
    answer: "Contact support with the trip or account involved and we'll look into it.",
  },
  {
    category: 'account',
    question: 'How do I reset my password?',
    answer: 'Use "Forgot password?" on the sign-in page — we\'ll email a reset code to your college email address.',
  },
  {
    category: 'account',
    question: 'Can I change my phone number or password?',
    answer: 'Yes — open your Profile from the top-right account menu to update your phone number, first name, or password anytime.',
  },
];

export function FaqPage() {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryKey | 'all'>('all');

  const normalizedQuery = query.trim().toLowerCase();

  const groups = useMemo(() => {
    return CATEGORIES.map((category) => ({
      ...category,
      items: FAQ_ITEMS.filter((item) => item.category === category.key).filter(
        (item) =>
          !normalizedQuery ||
          item.question.toLowerCase().includes(normalizedQuery) ||
          item.answer.toLowerCase().includes(normalizedQuery)
      ),
    })).filter((group) => (activeCategory === 'all' || group.key === activeCategory) && group.items.length > 0);
  }, [activeCategory, normalizedQuery]);

  const showExtras = !normalizedQuery;

  return (
    <section className="px-6 py-16">
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="font-heading text-4xl font-extrabold leading-tight text-ink sm:text-5xl">
          Questions? We&rsquo;ve got answers.
        </h1>
        <p className="mt-3 text-muted-foreground">Everything you need to know about finding, posting, and sharing rides.</p>

        <div className="relative mt-8">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search "phone number", "verification", "matching"…'
            className="h-12 rounded-full pl-11"
          />
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-medium transition',
              activeCategory === 'all' ? 'bg-transit text-white' : 'bg-card text-ink ring-1 ring-line hover:bg-accent'
            )}
          >
            All
          </button>
          {CATEGORIES.map((category) => (
            <button
              key={category.key}
              type="button"
              onClick={() => setActiveCategory(category.key)}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-medium transition',
                activeCategory === category.key ? 'bg-transit text-white' : 'bg-card text-ink ring-1 ring-line hover:bg-accent'
              )}
            >
              {category.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto mt-12 flex max-w-3xl flex-col gap-6">
        {groups.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">No questions match &ldquo;{query}&rdquo;.</p>
        ) : (
          groups.map((group) => (
            <div key={group.key} className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line sm:p-8">
              <div className="flex items-center gap-2.5 border-b border-line pb-4">
                <group.icon className="size-5 text-transit" />
                <h2 className="font-heading text-xl font-bold text-ink">{group.label}</h2>
              </div>
              <Accordion className="mt-2">
                {group.items.map((item) => (
                  <AccordionItem key={item.question} value={item.question} className="border-b border-line last:border-0">
                    <AccordionTrigger className="text-base">{item.question}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground">{item.answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ))
        )}

        {showExtras && (activeCategory === 'all' || activeCategory === 'privacy-safety') && (
          <div className="flex flex-col gap-4 rounded-2xl bg-info-subtle p-6 sm:flex-row sm:items-center sm:p-8">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-card text-navy">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h3 className="font-heading text-lg font-bold text-ink">Your privacy comes first</h3>
              <p className="mt-1 text-sm text-navy-light">
                We take your safety seriously. Your phone number is only shared after a ride is mutually accepted, and every user is a
                verified student.
              </p>
              <Link to="/privacy" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-transit hover:underline">
                Read privacy policy <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        )}

        {showExtras && activeCategory === 'all' && (
          <div className="rounded-2xl border border-line bg-card p-6 sm:p-8">
            <div className="flex items-center gap-2.5">
              <Info className="size-5 text-muted-foreground" />
              <h3 className="font-heading text-base font-bold text-ink">Is UniCab officially affiliated with any college?</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              No. UniCab is built by students for the college student community — it isn&rsquo;t officially affiliated with or operated by
              any college or university administration.
            </p>
          </div>
        )}
      </div>

      <div className="mx-auto mt-16 flex max-w-lg flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-info-subtle text-navy">
          <LifeBuoy className="size-6" />
        </span>
        <h2 className="font-heading text-2xl font-extrabold text-ink">Still need help?</h2>
        <p className="text-sm text-muted-foreground">Can&rsquo;t find what you&rsquo;re looking for? Reach out to the support team.</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Button className="bg-navy text-white hover:bg-navy/90" render={<Link to="/support">Contact support</Link>} />
          <Button variant="outline" render={<Link to="/">Back to home</Link>} />
        </div>
      </div>
    </section>
  );
}
