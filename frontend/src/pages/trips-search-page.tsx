import { ArrowLeftRight, CalendarIcon, Clock, Loader2, MapPin, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { ApiError } from '@/api/client';
import { createConnection } from '@/api/connections';
import type { PlaceSelection } from '@/api/locations';
import { createTrip, getMyTrips, markTripDone, searchTrips, type SearchResult, type Trip } from '@/api/trips';
import { EmptyState } from '@/components/empty-state';
import { LocationField } from '@/components/location-picker';
import { RouteLine, TripStub, TripStubSkeleton, type StubTone } from '@/components/trip-stub';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { withMinDuration } from '@/lib/async';
import {
  buildTimeSlots,
  formatPickerDate,
  formatTimeValue,
  getPostingDateWindow,
  parseDateInputValue,
  toDateInputValue,
} from '@/lib/datetime';
import { cn } from '@/lib/utils';

const TIME_SLOTS = buildTimeSlots(15);
const RADIUS_OPTIONS = [2, 5, 10] as const;

const FIELD_TRIGGER_BASE =
  'flex w-full flex-col items-start gap-1 rounded-xl px-4 py-2.5 text-left ring-1 ring-input transition hover:bg-accent/50';

function RouteFieldPair({
  from,
  to,
  onFromChange,
  onToChange,
}: {
  from: PlaceSelection;
  to: PlaceSelection;
  onFromChange: (value: PlaceSelection) => void;
  onToChange: (value: PlaceSelection) => void;
}) {
  function handleSwap() {
    onFromChange(to);
    onToChange(from);
  }

  return (
    <div className="relative flex flex-col rounded-xl ring-1 ring-input sm:flex-row">
      <LocationField label="From" placeholder="Leaving from (search or pin)" value={from} onChange={onFromChange} />

      <div className="h-px w-full shrink-0 bg-line sm:h-auto sm:w-px" />

      <LocationField label="To" placeholder="Going to (search or pin)" value={to} onChange={onToChange} />

      <button
        type="button"
        onClick={handleSwap}
        aria-label="Swap from and to"
        className="absolute left-1/2 top-1/2 z-10 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-card text-transit shadow-sm transition hover:bg-accent hover:text-accent-foreground"
      >
        <ArrowLeftRight className="size-4 rotate-90 sm:rotate-0" />
      </button>
    </div>
  );
}

function DateField({
  value,
  onChange,
  label = 'Date',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const { min, max } = getPostingDateWindow();
  const minDate = parseDateInputValue(min);
  const maxDate = parseDateInputValue(max);
  const selected = value ? parseDateInputValue(value) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={FIELD_TRIGGER_BASE}>
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CalendarIcon className="size-3.5" /> {label}
        </span>
        <span
          className={cn(
            'font-mono text-base font-medium whitespace-nowrap text-ink',
            !selected && 'font-sans font-normal text-muted-foreground'
          )}
        >
          {selected ? formatPickerDate(selected) : 'Select date'}
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? minDate}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={{ before: minDate, after: maxDate }}
          onSelect={(date) => {
            if (!date) return;
            onChange(toDateInputValue(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function TimeField({
  value,
  onChange,
  label = 'Time',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={FIELD_TRIGGER_BASE}>
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Clock className="size-3.5" /> {label}
        </span>
        <span
          className={cn(
            'font-mono text-base font-medium whitespace-nowrap text-ink',
            !value && 'font-sans font-normal text-muted-foreground'
          )}
        >
          {value ? formatTimeValue(value) : 'Select time'}
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2">
        <div className="grid max-h-64 grid-cols-3 gap-1 overflow-y-auto">
          {TIME_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => {
                onChange(slot);
                setOpen(false);
              }}
              className={cn(
                'rounded-lg px-2 py-1.5 text-center font-mono text-xs tabular-nums transition',
                value === slot ? 'bg-transit text-primary-foreground' : 'hover:bg-accent hover:text-accent-foreground'
              )}
            >
              {formatTimeValue(slot)}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function DateTimeFields({
  date,
  time,
  onDateChange,
  onTimeChange,
  dateLabel = 'Date',
  timeLabel = 'Time',
}: {
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  dateLabel?: string;
  timeLabel?: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <DateField value={date} onChange={onDateChange} label={dateLabel} />
      <TimeField value={time} onChange={onTimeChange} label={timeLabel} />
    </div>
  );
}

const TRIP_STATUS: Record<Trip['status'], { label: string; tone: StubTone }> = {
  active: { label: 'Active', tone: 'active' },
  done: { label: 'Done', tone: 'done' },
  expired: { label: 'Expired', tone: 'expired' },
};

function PostTripForm({ onPosted }: { onPosted: (trip: Trip) => void }) {
  const [fromPlace, setFromPlace] = useState<PlaceSelection>({ name: '' });
  const [toPlace, setToPlace] = useState<PlaceSelection>({ name: '' });
  const [travelDate, setTravelDate] = useState('');
  const [travelTime, setTravelTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fromPlace.name.trim() || !toPlace.name.trim()) {
      setError('Please enter or pin both a pickup and drop-off location.');
      return;
    }

    if (!travelDate || !travelTime) {
      setError('Please select both a date and time.');
      return;
    }

    setIsSubmitting(true);
    try {
      const trip = await withMinDuration(
        createTrip({
          fromLocation: fromPlace.name.trim(),
          toLocation: toPlace.name.trim(),
          fromLat: fromPlace.lat,
          fromLng: fromPlace.lng,
          toLat: toPlace.lat,
          toLng: toPlace.lng,
          travelAt: new Date(`${travelDate}T${travelTime}`).toISOString(),
        })
      );
      onPosted(trip);
      toast.success('Trip posted.');
      setFromPlace({ name: '' });
      setToPlace({ name: '' });
      setTravelDate('');
      setTravelTime('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line sm:p-6">
      <h2 className="font-heading text-lg font-medium text-ink">Post a trip</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Search or pin your route so students from your college can match with you.
      </p>
      <form className="mt-5 flex flex-col gap-4" onSubmit={handleSubmit}>
        <RouteFieldPair from={fromPlace} to={toPlace} onFromChange={setFromPlace} onToChange={setToPlace} />
        <DateTimeFields date={travelDate} time={travelTime} onDateChange={setTravelDate} onTimeChange={setTravelTime} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={isSubmitting} className="w-full bg-transit hover:bg-transit/90">
          {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
          {isSubmitting ? 'Posting…' : 'Post trip'}
        </Button>
      </form>
    </div>
  );
}

function MyTrips({ trips, onTripUpdated }: { trips: Trip[]; onTripUpdated: (trip: Trip) => void }) {
  const [markingId, setMarkingId] = useState<string | null>(null);

  async function handleMarkDone(id: string) {
    setMarkingId(id);
    try {
      await withMinDuration(markTripDone(id));
      onTripUpdated({ ...trips.find((t) => t.id === id)!, status: 'done' });
      toast.success('Trip marked done.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div>
      <h2 className="font-heading text-lg font-medium text-ink">Your trips</h2>
      {trips.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="No trips posted yet"
            description="Post a trip on the left and it'll show up here — you can mark it done once your ride happens."
          />
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {trips.map((trip) => (
            <TripStub
              key={trip.id}
              primary={<RouteLine from={trip.fromLocation} to={trip.toLocation} />}
              travelAt={trip.travelAt}
              status={TRIP_STATUS[trip.status]}
              action={
                trip.status === 'active' && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={markingId === trip.id}
                    onClick={() => handleMarkDone(trip.id)}
                  >
                    {markingId === trip.id && <Loader2 className="size-3.5 animate-spin" />}
                    {markingId === trip.id ? 'Marking…' : 'Mark done'}
                  </Button>
                )
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function formatDistanceBadge(result: SearchResult): string | null {
  if (result.fromDistanceKm == null || result.toDistanceKm == null) return null;
  if (result.fromDistanceKm < 0.2 && result.toDistanceKm < 0.2) {
    return 'Exact pin match';
  }
  return `${result.fromDistanceKm} km from pickup · ${result.toDistanceKm} km from drop`;
}

function SearchTrips() {
  const [fromPlace, setFromPlace] = useState<PlaceSelection>({ name: '' });
  const [toPlace, setToPlace] = useState<PlaceSelection>({ name: '' });
  const [travelDate, setTravelDate] = useState('');
  const [travelTime, setTravelTime] = useState('');
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fromPlace.name.trim() || !toPlace.name.trim()) {
      setError('Please enter or pin both a pickup and drop-off location.');
      return;
    }

    if (!travelDate || !travelTime) {
      setError('Please select both a date and time.');
      return;
    }

    setIsSearching(true);
    try {
      const data = await withMinDuration(
        searchTrips({
          fromLocation: fromPlace.name.trim(),
          toLocation: toPlace.name.trim(),
          fromLat: fromPlace.lat,
          fromLng: fromPlace.lng,
          toLat: toPlace.lat,
          toLng: toPlace.lng,
          radiusKm,
          travelAt: new Date(`${travelDate}T${travelTime}`).toISOString(),
        })
      );
      setResults(data);
      setSentIds(new Set(data.filter((result) => result.alreadyRequested).map((result) => result.id)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSearching(false);
    }
  }

  async function handleConnect(tripId: string) {
    setConnectingId(tripId);
    try {
      await withMinDuration(createConnection(tripId));
      setSentIds((prev) => new Set(prev).add(tripId));
      toast.success('Request sent.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setConnectingId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line lg:sticky lg:top-20 lg:self-start">
        <h2 className="font-heading text-lg font-medium text-ink">Find a ride partner</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Shows trips from your college within 3 hours and your chosen map radius.
        </p>
        <form className="mt-5 flex flex-col gap-4" onSubmit={handleSearch}>
          <RouteFieldPair
            from={fromPlace}
            to={toPlace}
            onFromChange={setFromPlace}
            onToChange={setToPlace}
          />
          <DateTimeFields
            date={travelDate}
            time={travelTime}
            onDateChange={setTravelDate}
            onTimeChange={setTravelTime}
            dateLabel="Date"
            timeLabel="Around"
          />
          <div className="flex items-center justify-between rounded-xl px-4 py-2 ring-1 ring-input">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MapPin className="size-3.5 text-transit" /> Match radius
            </span>
            <div className="flex items-center gap-1">
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRadiusKm(km)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 font-mono text-xs font-medium transition',
                    radiusKm === km
                      ? 'bg-transit text-white'
                      : 'text-muted-foreground hover:bg-accent hover:text-ink'
                  )}
                >
                  {km} km
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={isSearching} className="w-full bg-transit hover:bg-transit/90">
            {isSearching && <Loader2 className="size-3.5 animate-spin" />}
            {isSearching ? 'Searching…' : 'Search'}
          </Button>
        </form>
      </div>

      <div>
        {isSearching ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <TripStubSkeleton />
            <TripStubSkeleton />
          </div>
        ) : results === null ? (
          <EmptyState
            title="Search to see who's already going"
            description="Pick or pin a route and time on the left. Every trip from your college within a 3-hour window and your selected radius shows up here."
          />
        ) : results.length === 0 ? (
          <EmptyState
            title="No matches for this route yet"
            description="Nobody from your college has posted a trip within this radius and time window yet. Post it yourself above — others searching later will find you."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {results.map((result) => {
              const distLabel = formatDistanceBadge(result);
              return (
                <TripStub
                  key={result.id}
                  primary={<p className="font-heading text-base font-medium text-ink sm:text-lg">{result.firstName}</p>}
                  secondary={
                    <span className="flex flex-col gap-1">
                      <span className="font-medium text-ink/80">
                        {result.fromLocation} &rarr; {result.toLocation}
                      </span>
                      {distLabel && (
                        <span className="inline-flex items-center gap-1 text-xs text-transit">
                          <MapPin className="size-3" /> {distLabel}
                        </span>
                      )}
                    </span>
                  }
                  travelAt={result.travelAt}
                  status={{ label: 'Available', tone: 'active' }}
                  action={
                    <Button
                      size="sm"
                      className="bg-transit hover:bg-transit/90"
                      disabled={connectingId === result.id || sentIds.has(result.id)}
                      onClick={() => handleConnect(result.id)}
                    >
                      {sentIds.has(result.id) ? (
                        'Sent'
                      ) : connectingId === result.id ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" /> Sending…
                        </>
                      ) : (
                        <>
                          <Send className="size-3.5" /> Connect
                        </>
                      )}
                    </Button>
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function TripsSearchPage() {
  const [myTrips, setMyTrips] = useState<Trip[]>([]);

  useEffect(() => {
    getMyTrips()
      .then(setMyTrips)
      .catch((err) => toast.error(err instanceof ApiError ? err.message : 'Failed to load your trips.'));
  }, []);

  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-14 px-6 py-12">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-ink">Find a ride</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Post where you're going, or find someone from your college already heading that way.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <PostTripForm onPosted={(trip) => setMyTrips((prev) => [trip, ...prev])} />
        <MyTrips
          trips={myTrips}
          onTripUpdated={(updated) => setMyTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))}
        />
      </div>

      <SearchTrips />
    </section>
  );
}
