import { Phone } from 'lucide-react';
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
import { TripStub, type StubTone } from '@/components/trip-stub';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function ContactDialog({ connectionId, onClose }: { connectionId: string | null; onClose: () => void }) {
  const [contact, setContact] = useState<Contact | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!connectionId) {
      setContact(null);
      setError(null);
      return;
    }
    getConnectionContact(connectionId)
      .then(setContact)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load contact.'));
  }, [connectionId]);

  return (
    <Dialog open={connectionId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">Contact details</DialogTitle>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!error && !contact && <p className="text-sm text-muted-foreground">Loading…</p>}
        {contact && (
          <div className="flex items-center gap-3 rounded-xl bg-stub p-4">
            <span className="flex size-10 items-center justify-center rounded-full bg-transit/10 text-transit">
              <Phone className="size-4" />
            </span>
            <div>
              <p className="font-heading font-medium text-ink">{contact.firstName}</p>
              <a href={`tel:${contact.phone}`} className="font-mono text-sm text-transit hover:underline">
                {contact.phone}
              </a>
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
  onReveal: (id: string) => void;
}) {
  async function respond(id: string, status: 'accepted' | 'declined') {
    try {
      await updateConnection(id, status);
      onConnectionUpdated(id, status);
      toast.success(status === 'accepted' ? 'Request accepted.' : 'Request declined.');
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
        title="No requests yet"
        description="When someone wants to share a ride on one of your posted trips, their request lands here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {visible.map((c) => (
        <TripStub
          key={c.id}
          primary={<p className="font-heading text-base font-medium text-ink sm:text-lg">{c.requesterFirstName}</p>}
          secondary={`${c.trip.fromLocation} → ${c.trip.toLocation}`}
          travelAt={c.trip.travelAt}
          status={c.responded === 'accepted' ? { label: 'Accepted', tone: 'accepted' } : undefined}
          action={
            c.responded === 'accepted' ? (
              <Button size="sm" className="bg-transit hover:bg-transit/90" onClick={() => onReveal(c.id)}>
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
      ))}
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
  onReveal: (id: string) => void;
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
      {connections.map((c) => (
        <TripStub
          key={c.id}
          primary={<p className="font-heading text-base font-medium text-ink sm:text-lg">{c.tripOwnerFirstName}</p>}
          secondary={`${c.trip.fromLocation} → ${c.trip.toLocation}`}
          travelAt={c.trip.travelAt}
          status={OUTGOING_STATUS[c.status]}
          action={
            c.status === 'accepted' && (
              <Button size="sm" className="bg-transit hover:bg-transit/90" onClick={() => onReveal(c.id)}>
                Reveal contact
              </Button>
            )
          }
        />
      ))}
    </div>
  );
}

export function ConnectionsPage() {
  const [revealId, setRevealId] = useState<string | null>(null);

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

  return (
    <section className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-heading text-2xl font-medium text-ink">Connections</h1>
      <p className="mt-1 text-sm text-muted-foreground">Requests on your trips, and requests you've sent out.</p>
      <Tabs defaultValue="incoming" className="mt-6">
        <TabsList>
          <TabsTrigger value="incoming">Incoming</TabsTrigger>
          <TabsTrigger value="outgoing">Outgoing</TabsTrigger>
        </TabsList>
        <TabsContent value="incoming" className="mt-5">
          <IncomingTab
            connections={incoming}
            isLoading={isLoadingIn}
            onConnectionUpdated={handleIncomingUpdated}
            onReveal={setRevealId}
          />
        </TabsContent>
        <TabsContent value="outgoing" className="mt-5">
          <OutgoingTab connections={outgoing} isLoading={isLoadingOut} onReveal={setRevealId} />
        </TabsContent>
      </Tabs>
      <ContactDialog connectionId={revealId} onClose={() => setRevealId(null)} />
    </section>
  );
}
