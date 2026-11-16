import {
  ArrowLeftRight,
  CalendarIcon,
  Clock,
  Compass,
  Loader2,
  MapPin,
  PlusCircle,
  Search,
  Send,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { useAuth } from '@/hooks/use-auth';
import { withMinDuration } from '@/lib/async';
import {
  buildTimeSlots,
  formatPickerDate,
  formatTimeValue,
  getFutureDateTimePreset,
  getPostingDateWindow,
  parseDateInputValue,
  toDateInputValue,
} from '@/lib/datetime';
import { cn } from '@/lib/utils';

const TIME_SLOTS = buildTimeSlots(15);
const RADIUS_OPTIONS = [2, 5, 10] as const;

type TripsTabMode = 'search' | 'post' | 'my-trips';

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
    <div className="relative flex flex-col rounded-xl bg-platform/40 ring-1 ring-input">
      <LocationField
        label="From"
        placeholder="Search pickup or drop a map pin"
        value={from}
        onChange={onFromChange}
      />

      <div className="h-px w-full shrink-0 bg-line" />

      <LocationField
        label="To"
        placeholder="Search destination or drop a map pin"
        value={to}
        onChange={onToChange}
      />

      <button
        type="button"
        onClick={handleSwap}
        aria-label="Swap from and to"
        className="absolute right-3.5 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-card text-transit shadow-xs transition hover:bg-accent hover:text-accent-foreground"
      >
        <ArrowLeftRight className="size-3.5 rotate-90" />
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
            'text-sm font-semibold tabular-nums whitespace-nowrap text-ink',
            !selected && 'font-normal text-muted-foreground'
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
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      if (!listRef.current) return;
      const targetSlot = value || getFutureDateTimePreset(30, 15).time;
      const btn = listRef.current.querySelector<HTMLButtonElement>(`[data-slot="${targetSlot}"]`);
      btn?.scrollIntoView({ block: 'center' });
    }, 30);
    return () => clearTimeout(timer);
  }, [open, value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={FIELD_TRIGGER_BASE}>
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Clock className="size-3.5" /> {label}
        </span>
        <span
          className={cn(
            'text-sm font-semibold tabular-nums whitespace-nowrap text-ink',
            !value && 'font-normal text-muted-foreground'
          )}
        >
          {value ? formatTimeValue(value) : 'Select time'}
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-2">
        <div ref={listRef} className="grid max-h-64 grid-cols-3 gap-1 overflow-y-auto">
          {TIME_SLOTS.map((slot) => (
            <button
              key={slot}
              data-slot={slot}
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
  function applyQuickPreset(kind: 'in1h' | 'evening' | 'tomorrowMorning') {
    if (kind === 'in1h') {
      const preset = getFutureDateTimePreset(60, 15);
      onDateChange(preset.date);
      onTimeChange(preset.time);
      return;
    }
    if (kind === 'evening') {
      const today = new Date();
      const target = new Date(today);
      if (today.getHours() >= 18) {
        target.setDate(target.getDate() + 1);
      }
      onDateChange(toDateInputValue(target));
      onTimeChange('18:00');
      return;
    }
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    onDateChange(toDateInputValue(tomorrow));
    onTimeChange('09:00');
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        <DateField value={date} onChange={onDateChange} label={dateLabel} />
        <TimeField value={time} onChange={onTimeChange} label={timeLabel} />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3 text-transit" /> Quick time:
        </span>
        <button
          type="button"
          onClick={() => applyQuickPreset('in1h')}
          className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-ink transition hover:bg-transit/15 hover:text-transit"
        >
          In 1 hr
        </button>
        <button
          type="button"
          onClick={() => applyQuickPreset('evening')}
          className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-ink transition hover:bg-transit/15 hover:text-transit"
        >
          6:00 PM
        </button>
        <button
          type="button"
          onClick={() => applyQuickPreset('tomorrowMorning')}
          className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-ink transition hover:bg-transit/15 hover:text-transit"
        >
          Tomorrow 9 AM
        </button>
      </div>
    </div>
  );
}

const TRIP_STATUS: Record<Trip['status'], { label: string; tone: StubTone }> = {
  active: { label: 'Active', tone: 'active' },
  done: { label: 'Done', tone: 'done' },
  expired: { label: 'Expired', tone: 'expired' },
};

function PostTripForm({
  onPosted,
  initialFrom,
  initialTo,
  initialDate,
  initialTime,
}: {
  onPosted: (trip: Trip) => void;
  initialFrom?: PlaceSelection;
  initialTo?: PlaceSelection;
  initialDate?: string;
  initialTime?: string;
}) {
  const defaultPreset = getFutureDateTimePreset(60, 15);
  const [fromPlace, setFromPlace] = useState<PlaceSelection>(initialFrom ?? { name: '' });
  const [toPlace, setToPlace] = useState<PlaceSelection>(initialTo ?? { name: '' });
  const [travelDate, setTravelDate] = useState(initialDate || defaultPreset.date);
  const [travelTime, setTravelTime] = useState(initialTime || defaultPreset.time);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialFrom?.name) setFromPlace(initialFrom);
    if (initialTo?.name) setToPlace(initialTo);
    if (initialDate) setTravelDate(initialDate);
    if (initialTime) setTravelTime(initialTime);
  }, [initialFrom, initialTo, initialDate, initialTime]);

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
      toast.success('Trip posted! Peers from your college can now match with you.');
      setFromPlace({ name: '' });
      setToPlace({ name: '' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line sm:p-6">
      <h2 className="font-heading text-lg font-bold text-ink">Post a trip</h2>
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

function MyTrips({
  trips,
  onTripUpdated,
  onSwitchToPost,
}: {
  trips: Trip[];
  onTripUpdated: (trip: Trip) => void;
  onSwitchToPost: () => void;
}) {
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
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-ink">Your trips</h2>
        <span className="rounded-full bg-info-subtle px-2.5 py-0.5 text-xs font-semibold text-navy-light">
          {trips.filter((t) => t.status === 'active').length} active
        </span>
      </div>
      {trips.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="No trips posted yet"
            description="Post a trip when you're planning to travel — students from your college heading the same way can request to join."
            action={
              <Button size="sm" className="bg-transit hover:bg-transit/90" onClick={onSwitchToPost}>
                <PlusCircle className="size-3.5" /> Post your first trip
              </Button>
            }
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

function SearchTrips({
  initialFromName,
  initialToName,
  onPostedFromSearch,
}: {
  initialFromName: string;
  initialToName: string;
  onPostedFromSearch: (trip: Trip) => void;
}) {
  const { user } = useAuth();
  const collegeDomain = user?.email?.split('@')[1] ?? 'your college';
  const defaultPreset = getFutureDateTimePreset(60, 15);
  const [fromPlace, setFromPlace] = useState<PlaceSelection>({ name: initialFromName });
  const [toPlace, setToPlace] = useState<PlaceSelection>({ name: initialToName });
  const [travelDate, setTravelDate] = useState(defaultPreset.date);
  const [travelTime, setTravelTime] = useState(defaultPreset.time);
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isPostingDirect, setIsPostingDirect] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (initialFromName) setFromPlace((prev) => ({ ...prev, name: initialFromName }));
    if (initialToName) setToPlace((prev) => ({ ...prev, name: initialToName }));
  }, [initialFromName, initialToName]);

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

  async function handleQuickPostSearchedRoute() {
    if (!fromPlace.name.trim() || !toPlace.name.trim() || !travelDate || !travelTime) return;
    setIsPostingDirect(true);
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
      toast.success('Trip posted! Others searching this route will now find you.');
      onPostedFromSearch(trip);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not post trip.');
    } finally {
      setIsPostingDirect(false);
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
    <div className="grid gap-6 lg:grid-cols-[410px_1fr]">
      <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line sm:p-6 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-ink">Find a ride partner</h2>
          <span className="rounded-full bg-info-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-navy-light">
            @{collegeDomain}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Shows trips from <strong className="font-medium text-ink">@{collegeDomain}</strong> within &plusmn;3 hours and your chosen map radius.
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
            {isSearching ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
            {isSearching ? 'Searching…' : 'Search rides'}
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
            description="Pick or pin a route and time. Every active trip from your college within a 3-hour window and your selected radius shows up here."
          />
        ) : results.length === 0 ? (
          <EmptyState
            title="No matches for this route yet"
            description="Nobody from your college has posted a trip within this radius and time window yet. Post your searched route in 1 tap so others find you!"
            action={
              <Button
                size="sm"
                disabled={isPostingDirect}
                onClick={handleQuickPostSearchedRoute}
                className="bg-transit hover:bg-transit/90"
              >
                {isPostingDirect ? <Loader2 className="size-3.5 animate-spin" /> : <PlusCircle className="size-3.5" />}
                {isPostingDirect ? 'Posting your trip…' : 'Post this route as a trip'}
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted-foreground">
                Found <strong className="text-ink">{results.length}</strong>{' '}
                {results.length === 1 ? 'student' : 'students'} heading your way
              </p>
              <button
                type="button"
                disabled={isPostingDirect}
                onClick={handleQuickPostSearchedRoute}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-transit hover:underline"
              >
                <PlusCircle className="size-3.5" /> Also post my own trip for this route
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map((result) => {
                const distLabel = formatDistanceBadge(result);
                return (
                  <TripStub
                    key={result.id}
                    primary={<p className="font-heading text-base font-bold text-ink sm:text-lg">{result.firstName}</p>}
                    secondary={
                      <span className="flex flex-col gap-1">
                        <span className="font-medium text-ink/80">
                          {result.fromLocation} &rarr; {result.toLocation}
                        </span>
                        {distLabel && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-transit">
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
          </div>
        )}
      </div>
    </div>
  );
}

export function TripsSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const modeParam = searchParams.get('mode');
  const activeMode: TripsTabMode =
    modeParam === 'post' || modeParam === 'my-trips' ? modeParam : 'search';

  const initialFrom = searchParams.get('from') ?? '';
  const initialTo = searchParams.get('to') ?? '';

  const [myTrips, setMyTrips] = useState<Trip[]>([]);

  useEffect(() => {
    getMyTrips()
      .then(setMyTrips)
      .catch((err) => toast.error(err instanceof ApiError ? err.message : 'Failed to load your trips.'));
  }, []);

  function setMode(nextMode: TripsTabMode) {
    const next = new URLSearchParams(searchParams);
    next.set('mode', nextMode);
    setSearchParams(next, { replace: true });
  }

  const activeTripCount = myTrips.filter((t) => t.status === 'active').length;

  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-ink sm:text-3xl">Rides &amp; Trips</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search for peers from your college heading your way, or post your own trip.
          </p>
        </div>

        <div className="grid grid-cols-3 rounded-xl bg-muted p-1 ring-1 ring-line sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm',
              activeMode === 'search'
                ? 'bg-card text-transit shadow-xs ring-1 ring-line/60'
                : 'text-muted-foreground hover:text-ink'
            )}
          >
            <Compass className="size-4" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('post')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm',
              activeMode === 'post'
                ? 'bg-card text-transit shadow-xs ring-1 ring-line/60'
                : 'text-muted-foreground hover:text-ink'
            )}
          >
            <PlusCircle className="size-4" />
            <span>Post trip</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('my-trips')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm',
              activeMode === 'my-trips'
                ? 'bg-card text-transit shadow-xs ring-1 ring-line/60'
                : 'text-muted-foreground hover:text-ink'
            )}
          >
            <Ticket className="size-4" />
            <span>My trips</span>
            {activeTripCount > 0 && (
              <span className="ml-0.5 rounded-full bg-transit/15 px-1.5 py-0.2 text-[11px] font-bold text-transit">
                {activeTripCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeMode === 'search' && (
        <SearchTrips
          initialFromName={initialFrom}
          initialToName={initialTo}
          onPostedFromSearch={(trip) => {
            setMyTrips((prev) => [trip, ...prev]);
            setMode('my-trips');
          }}
        />
      )}

      {activeMode === 'post' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <PostTripForm
            initialFrom={initialFrom ? { name: initialFrom } : undefined}
            initialTo={initialTo ? { name: initialTo } : undefined}
            onPosted={(trip) => {
              setMyTrips((prev) => [trip, ...prev]);
            }}
          />
          <MyTrips
            trips={myTrips}
            onTripUpdated={(updated) => setMyTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))}
            onSwitchToPost={() => setMode('post')}
          />
        </div>
      )}

      {activeMode === 'my-trips' && (
        <div className="mx-auto w-full max-w-3xl">
          <MyTrips
            trips={myTrips}
            onTripUpdated={(updated) => setMyTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))}
            onSwitchToPost={() => setMode('post')}
          />
        </div>
      )}
    </section>
  );
}
