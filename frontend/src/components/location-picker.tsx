import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Clock, Crosshair, Loader2, MapPin, Navigation, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import {
  DEFAULT_MAP_CENTER,
  reverseGeocode,
  searchPlaces,
  type PlaceSelection,
} from '@/api/locations';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const RECENT_PLACES_KEY = 'unicab_recent_places_v1';
const QUICK_PLACE_CHIPS = ['Railway Station', 'Metro Station', 'Airport', 'Campus Main Gate'] as const;

function loadRecentPlaces(): PlaceSelection[] {
  try {
    const raw = localStorage.getItem(RECENT_PLACES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PlaceSelection =>
          Boolean(item && typeof item === 'object' && typeof (item as PlaceSelection).name === 'string')
      )
      .slice(0, 4);
  } catch {
    return [];
  }
}

function saveRecentPlace(place: PlaceSelection) {
  const trimmed = place.name.trim();
  if (!trimmed) return;
  try {
    const existing = loadRecentPlaces().filter((p) => p.name.toLowerCase() !== trimmed.toLowerCase());
    const updated = [{ ...place, name: trimmed }, ...existing].slice(0, 4);
    localStorage.setItem(RECENT_PLACES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

const PIN_MARKER_ICON = L.divIcon({
  className: 'unicab-map-pin',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#F97316;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(11,31,58,0.35);">
    <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
  </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

function MapPinDialog({
  open,
  onOpenChange,
  initialValue,
  onConfirm,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: PlaceSelection;
  onConfirm: (selection: PlaceSelection) => void;
  title: string;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialValue.lat ?? DEFAULT_MAP_CENTER.lat,
    lng: initialValue.lng ?? DEFAULT_MAP_CENTER.lng,
  });
  const [placeName, setPlaceName] = useState(initialValue.name || '');
  const [isReversing, setIsReversing] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [mapQuery, setMapQuery] = useState('');
  const [mapSuggestions, setMapSuggestions] = useState<PlaceSelection[]>([]);
  const [isSearchingMap, setIsSearchingMap] = useState(false);

  async function lookupPinAddress(lat: number, lng: number) {
    setIsReversing(true);
    try {
      const place = await reverseGeocode(lat, lng);
      setPlaceName(place.name);
    } finally {
      setIsReversing(false);
    }
  }

  function movePin(lat: number, lng: number, pan = true, shouldReverse = true) {
    setCoords({ lat, lng });
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (pan && mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], Math.max(mapInstanceRef.current.getZoom(), 15));
    }
    if (shouldReverse) {
      void lookupPinAddress(lat, lng);
    }
  }

  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  useEffect(() => {
    if (!open) return;

    const currentInitial = initialValueRef.current;
    const startLat = currentInitial.lat ?? DEFAULT_MAP_CENTER.lat;
    const startLng = currentInitial.lng ?? DEFAULT_MAP_CENTER.lng;
    setCoords({ lat: startLat, lng: startLng });
    setPlaceName(currentInitial.name || '');

    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const map = L.map(mapContainerRef.current, {
        center: [startLat, startLng],
        zoom: currentInitial.lat ? 15 : 12,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const marker = L.marker([startLat, startLng], {
        draggable: true,
        icon: PIN_MARKER_ICON,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        movePin(pos.lat, pos.lng, false, true);
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        movePin(e.latlng.lat, e.latlng.lng, false, true);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;

      if (!currentInitial.name) {
        void lookupPinAddress(startLat, startLng);
      }
    }, 50);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [open]);

  useEffect(() => {
    const trimmed = mapQuery.trim();
    if (trimmed.length < 2) {
      setMapSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingMap(true);
      try {
        const results = await searchPlaces(trimmed, controller.signal);
        setMapSuggestions(results);
      } catch {
        // Ignore aborted requests
      } finally {
        setIsSearchingMap(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mapQuery]);

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        movePin(position.coords.latitude, position.coords.longitude, true, true);
      },
      () => {
        setIsLocating(false);
        toast.error('Could not access your location. Please check browser permissions.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleConfirm() {
    const finalName = placeName.trim() || `Pinned location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;
    onConfirm({
      name: finalName,
      lat: coords.lat,
      lng: coords.lng,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading">{title}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={mapQuery}
              onChange={(e) => setMapQuery(e.target.value)}
              placeholder="Search college, railway station, airport, sector…"
              className="pl-9 pr-20"
            />
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-md bg-accent px-2 py-1 text-xs font-medium text-ink transition hover:bg-transit/15 hover:text-transit"
            >
              {isLocating ? <Loader2 className="size-3 animate-spin" /> : <Crosshair className="size-3" />}
              GPS
            </button>

            {mapSuggestions.length > 0 && (
              <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-lg">
                {mapSuggestions.map((item, idx) => (
                  <button
                    key={`${item.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      setPlaceName(item.name);
                      setMapQuery('');
                      setMapSuggestions([]);
                      if (item.lat !== undefined && item.lng !== undefined) {
                        movePin(item.lat, item.lng, true, false);
                      }
                    }}
                    className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-accent"
                  >
                    <MapPin className="mt-0.5 size-4 shrink-0 text-transit" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{item.name}</p>
                      {item.subtitle && <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative overflow-hidden rounded-xl border border-line bg-muted">
            <div ref={mapContainerRef} className="h-64 w-full sm:h-72" />
            <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded-md bg-card/90 px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-sm backdrop-blur">
              Tap anywhere or drag the orange pin
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-accent/50 px-3.5 py-2.5 ring-1 ring-line">
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Selected location
              </span>
              <p className="truncate text-sm font-medium text-ink">
                {isReversing || isSearchingMap ? 'Finding address…' : placeName || 'Tap on the map to drop a pin'}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              className="shrink-0 bg-transit hover:bg-transit/90"
              disabled={isReversing}
              onClick={handleConfirm}
            >
              Confirm pin
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LocationField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: PlaceSelection;
  onChange: (value: PlaceSelection) => void;
}) {
  const [inputText, setInputText] = useState(value.name);
  const [suggestions, setSuggestions] = useState<PlaceSelection[]>([]);
  const [recentPlaces, setRecentPlaces] = useState<PlaceSelection[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setInputText(value.name);
  }, [value.name]);

  useEffect(() => {
    if (isOpen) {
      setRecentPlaces(loadRecentPlaces());
    }
  }, [isOpen]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = inputText.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchPlaces(trimmed, controller.signal);
        setSuggestions(res);
      } catch {
        // Ignore aborted fetch
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputText, isOpen]);

  function handleSelectPlace(place: PlaceSelection) {
    saveRecentPlace(place);
    setRecentPlaces(loadRecentPlaces());
    setInputText(place.name);
    onChange(place);
    setIsOpen(false);
  }

  function handleUseGpsQuick() {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setIsSearching(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const place = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          handleSelectPlace(place);
        } finally {
          setIsSearching(false);
        }
      },
      () => {
        setIsSearching(false);
        toast.error('Could not access GPS location. Try pinning on the map instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  const hasCoords = value.lat !== undefined && value.lng !== undefined;

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1 px-4 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        <div className="flex items-center gap-1.5">
          {hasCoords && (
            <span className="inline-flex items-center gap-1 rounded-full bg-transit/10 px-1.5 py-0.5 text-[10px] font-semibold text-transit">
              <MapPin className="size-2.5" /> Pinned
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsMapOpen(true)}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-transit transition hover:bg-transit/10"
          >
            <MapPin className="size-3" /> Map pin
          </button>
        </div>
      </div>

      <div className="relative mt-0.5 flex items-center pr-8">
        <input
          type="text"
          value={inputText}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setInputText(next);
            setIsOpen(true);
            onChange({ name: next, lat: undefined, lng: undefined });
          }}
          placeholder={placeholder}
          className="w-full truncate bg-transparent pr-5 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-muted-foreground focus:outline-none"
        />
        {inputText && (
          <button
            type="button"
            aria-label="Clear location"
            onClick={() => {
              setInputText('');
              onChange({ name: '' });
              setSuggestions([]);
            }}
            className="absolute right-8 text-muted-foreground hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-line bg-card p-1.5 shadow-lg">
          <div className="flex items-center gap-1 border-b border-line pb-1.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsMapOpen(true);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-transit transition hover:bg-transit/10"
            >
              <MapPin className="size-3.5" /> Drop pin on map
            </button>
            <div className="h-4 w-px bg-line" />
            <button
              type="button"
              onClick={handleUseGpsQuick}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-accent"
            >
              <Navigation className="size-3.5 text-transit" /> Current location
            </button>
          </div>

          {isSearching ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-transit" /> Searching places…
            </div>
          ) : suggestions.length > 0 ? (
            <div className="mt-1 max-h-56 overflow-y-auto">
              {suggestions.map((place, idx) => (
                <button
                  key={`${place.name}-${idx}`}
                  type="button"
                  onClick={() => handleSelectPlace(place)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-accent'
                  )}
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-transit" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{place.name}</p>
                    {place.subtitle && <p className="truncate text-xs text-muted-foreground">{place.subtitle}</p>}
                  </div>
                </button>
              ))}
            </div>
          ) : inputText.trim().length >= 2 ? (
            <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">
              No exact place found — you can still use this text or click <strong>Drop pin on map</strong>.
            </p>
          ) : (
            <div className="mt-1.5 flex flex-col gap-2 px-1.5 py-1">
              {recentPlaces.length > 0 && (
                <div>
                  <span className="flex items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <Clock className="size-2.5" /> Recent places
                  </span>
                  <div className="mt-1 flex flex-col">
                    {recentPlaces.map((place, idx) => (
                      <button
                        key={`${place.name}-${idx}`}
                        type="button"
                        onClick={() => handleSelectPlace(place)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-accent"
                      >
                        <MapPin className="size-3.5 shrink-0 text-transit" />
                        <span className="truncate font-medium text-ink">{place.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="flex items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="size-2.5 text-transit" /> Quick search
                </span>
                <div className="mt-1 flex flex-wrap gap-1 px-1 pb-1">
                  {QUICK_PLACE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setInputText(chip);
                        onChange({ name: chip, lat: undefined, lng: undefined });
                      }}
                      className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-ink transition hover:bg-transit/15 hover:text-transit"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <MapPinDialog
        open={isMapOpen}
        onOpenChange={setIsMapOpen}
        initialValue={value}
        onConfirm={handleSelectPlace}
        title={`Pin ${label.toLowerCase()} location`}
      />
    </div>
  );
}
