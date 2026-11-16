import { Check, Copy, MessageCircle, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { ApiError } from '@/api/client';
import {
  getConnectionContact,
  getIncomingConnections,
  getOutgoingConnections,
  updateConnection,
  type Contact,
  type IncomingConnection,
  type OutgoingConnection,
} from '@/api/connections';
import { EmptyState } from '@/components/empty-state';
import { RouteLine, TripStub, type StubTone } from '@/components/trip-stub';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface RevealContext {
  id: string;
  routeLabel?: string;
}

function buildWhatsAppUrl(phone: string, firstName: string, routeLabel?: string): string {
  const digits = phone.replace(/\D/g, '');
  const intlPhone = digits.length === 10 ? `91${digits}` : digits;
  const routePart = routeLabel ? ` for the ${routeLabel} ride` : '';
  const text = `Hi ${firstName}! We matched on UniCab${routePart}. Let's coordinate our cab pickup!`;
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(text)}`;
}

function ContactDialog({
  reveal,
  onClose,
}: {
  reveal: RevealContext | null;
  onClose: () => void;
}) {
  const [contact, setContact] = useState<Contact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!reveal) {
      setContact(null);
      setError(null);
      setCopied(false);
      return;
    }
    getConnectionContact(reveal.id)
      .then(setContact)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load contact.'));
  }, [reveal]);

  async function handleCopy(phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      toast.success('Phone number copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy phone number.');
    }
  }

  return (
    <Dialog open={reveal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Ride partner contact</DialogTitle>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!error && !contact && <p className="text-sm text-muted-foreground">Loading contact details…</p>}
        {contact && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-stub p-4 ring-1 ring-line">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
                  {contact.firstName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="font-heading text-base font-bold text-ink">{contact.firstName}</p>
                  <p className="font-mono text-sm font-medium text-transit">{contact.phone}</p>
                  {reveal?.routeLabel && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{reveal.routeLabel}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(contact.phone)}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink transition hover:bg-accent"
              >
                {copied ? <Check className="size-3.5 text-transit" /> : <Copy className="size-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                className="w-full gap-1.5 bg-[#16a34a] text-white hover:bg-[#15803d]"
                render={
                  <a
                    href={buildWhatsAppUrl(contact.phone, contact.firstName, reveal?.routeLabel)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="size-4" /> WhatsApp
                  </a>
                }
              />
              <Button
                variant="outline"
                className="w-full gap-1.5"
                render={
                  <a href={`tel:${contact.phone}`}>
                    <Phone className="size-4 text-transit" /> Call now
                  </a>
                }
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

type IncomingWithResponse = IncomingConnection & { responded?: 'accepted' | 'declined' };

function IncomingTab({
  connections,
  isLoading,
  onConnectionUpdated,
  onReveal,
}: {
  connections: IncomingWithResponse[];
  isLoading: boolean;
  onConnectionUpdated: (id: string, status: 'accepted' | 'declined') => void;
  onReveal: (ctx: RevealContext) => void;
}) {
  async function respond(id: string, status: 'accepted' | 'declined') {
    try {
      await updateConnection(id, status);
      onConnectionUpdated(id, status);
      window.dispatchEvent(new CustomEvent('unicab:connections-updated'));
      toast.success(status === 'accepted' ? 'Request accepted! You can now view contact details.' : 'Request declined.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Something went wrong.');
    }
  }

  if (isLoading) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>;
  }

  const visible = connections.filter((c) => c.responded !== 'declined');

  if (visible.length === 0) {
    return (
      <EmptyState
        title="No incoming requests yet"
        description="When someone from your college wants to share a ride on one of your posted trips, their request lands here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {visible.map((c) => {
        const routeLabel = `${c.trip.fromLocation} → ${c.trip.toLocation}`;
        return (
          <TripStub
            key={c.id}
            primary={<p className="font-heading text-base font-bold text-ink sm:text-lg">{c.requesterFirstName}</p>}
            secondary={<RouteLine from={c.trip.fromLocation} to={c.trip.toLocation} />}
            travelAt={c.trip.travelAt}
            status={c.responded === 'accepted' ? { label: 'Accepted', tone: 'accepted' } : { label: 'New request', tone: 'pending' }}
            action={
              c.responded === 'accepted' ? (
                <Button
                  size="sm"
                  className="bg-transit hover:bg-transit/90"
                  onClick={() => onReveal({ id: c.id, routeLabel })}
                >
                  Reveal contact
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => respond(c.id, 'declined')}>
                    Decline
                  </Button>
                  <Button size="sm" className="bg-transit hover:bg-transit/90" onClick={() => respond(c.id, 'accepted')}>
                    Accept
                  </Button>
                </div>
              )
            }
          />
        );
      })}
    </div>
  );
}

const OUTGOING_STATUS: Record<OutgoingConnection['status'], { label: string; tone: StubTone }> = {
  pending: { label: 'Pending', tone: 'pending' },
  accepted: { label: 'Accepted', tone: 'accepted' },
  declined: { label: 'Declined', tone: 'declined' },
};

function OutgoingTab({
  connections,
  isLoading,
  onReveal,
}: {
  connections: OutgoingConnection[];
  isLoading: boolean;
  onReveal: (ctx: RevealContext) => void;
}) {
  if (isLoading) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>;
  }

  if (connections.length === 0) {
    return (
      <EmptyState
        title="No requests sent yet"
        description="Search for a ride partner and connect — requests you send will show up here until they're accepted."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {connections.map((c) => {
        const routeLabel = `${c.trip.fromLocation} → ${c.trip.toLocation}`;
        return (
          <TripStub
            key={c.id}
            primary={<p className="font-heading text-base font-bold text-ink sm:text-lg">{c.tripOwnerFirstName}</p>}
            secondary={<RouteLine from={c.trip.fromLocation} to={c.trip.toLocation} />}
            travelAt={c.trip.travelAt}
            status={OUTGOING_STATUS[c.status]}
            action={
              c.status === 'accepted' && (
                <Button
                  size="sm"
                  className="bg-transit hover:bg-transit/90"
                  onClick={() => onReveal({ id: c.id, routeLabel })}
                >
                  Reveal contact
                </Button>
              )
            }
          />
        );
      })}
    </div>
  );
}

export function ConnectionsPage() {
  const [reveal, setReveal] = useState<RevealContext | null>(null);

  const [incoming, setIncoming] = useState<IncomingWithResponse[]>([]);
  const [outgoing, setOutgoing] = useState<OutgoingConnection[]>([]);
  const [isLoadingIn, setIsLoadingIn] = useState(true);
  const [isLoadingOut, setIsLoadingOut] = useState(true);

  useEffect(() => {
    getIncomingConnections()
      .then(setIncoming)
      .catch((err) => toast.error(err instanceof ApiError ? err.message : 'Failed to load requests.'))
      .finally(() => setIsLoadingIn(false));

    getOutgoingConnections()
      .then(setOutgoing)
      .catch((err) => toast.error(err instanceof ApiError ? err.message : 'Failed to load requests.'))
      .finally(() => setIsLoadingOut(false));
  }, []);

  function handleIncomingUpdated(id: string, status: 'accepted' | 'declined') {
    setIncoming((prev) => prev.map((c) => (c.id === id ? { ...c, responded: status } : c)));
  }

  const pendingIncomingCount = incoming.filter((c) => !c.responded).length;
  const acceptedOutgoingCount = outgoing.filter((c) => c.status === 'accepted').length;

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-heading text-2xl font-extrabold text-ink sm:text-3xl">Connections</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Requests on your posted trips, and requests you've sent to college peers.
      </p>
      <Tabs defaultValue="incoming" className="mt-6">
        <TabsList>
          <TabsTrigger value="incoming" className="gap-1.5">
            Incoming
            {pendingIncomingCount > 0 && (
              <span className="rounded-full bg-transit px-1.5 py-0.2 text-[11px] font-bold text-white">
                {pendingIncomingCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="outgoing" className="gap-1.5">
            Outgoing
            {acceptedOutgoingCount > 0 && (
              <span className="rounded-full bg-transit/15 px-1.5 py-0.2 text-[11px] font-bold text-transit">
                {acceptedOutgoingCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="incoming" className="mt-5">
          <IncomingTab
            connections={incoming}
            isLoading={isLoadingIn}
            onConnectionUpdated={handleIncomingUpdated}
            onReveal={setReveal}
          />
        </TabsContent>
        <TabsContent value="outgoing" className="mt-5">
          <OutgoingTab connections={outgoing} isLoading={isLoadingOut} onReveal={setReveal} />
        </TabsContent>
      </Tabs>
      <ContactDialog reveal={reveal} onClose={() => setReveal(null)} />
    </section>
  );
}
