export type Location = string;

export interface PlaceSelection {
  name: string;
  subtitle?: string;
  lat?: number;
  lng?: number;
}

// Default map center (New Delhi / NCR region) when user hasn't shared GPS yet
export const DEFAULT_MAP_CENTER = {
  lat: 28.6139,
  lng: 77.209,
};

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    street?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

interface NominatimItem {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

function formatPhotonFeature(f: PhotonFeature): PlaceSelection | null {
  const coords = f.geometry?.coordinates;
  const props = f.properties;
  if (!coords || !props) return null;
  const [lng, lat] = coords;
  const primary = props.name || props.street || props.district || props.city;
  if (!primary) return null;

  const contextParts = [props.district, props.city, props.state]
    .filter((part): part is string => Boolean(part && part !== primary));
  const uniqueContext = Array.from(new Set(contextParts)).slice(0, 2);
  const subtitle = uniqueContext.join(', ');
  const fullName = subtitle ? `${primary}, ${uniqueContext[0]}` : primary;

  return {
    name: fullName,
    subtitle: subtitle || props.country,
    lat,
    lng,
  };
}

/**
 * Search places by text query using OpenStreetMap (Photon + Nominatim fallback).
 * Can be swapped to Google Places Autocomplete API later in this single file.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSelection[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(trimmed)}&countrycodes=in&addressdetails=1&limit=6`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as NominatimItem[];
      if (Array.isArray(data) && data.length > 0) {
        return data.map((item) => {
          const parts = item.display_name.split(',').map((p) => p.trim());
          const primary = item.name || parts[0] || trimmed;
          const secondary = parts.slice(1, 3).join(', ');
          const cleanName = parts.slice(0, 2).join(', ');
          return {
            name: cleanName || primary,
            subtitle: secondary,
            lat: Number.parseFloat(item.lat),
            lng: Number.parseFloat(item.lon),
          };
        });
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
  }

  // Fallback to Photon geocoder
  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=6&lat=${DEFAULT_MAP_CENTER.lat}&lon=${DEFAULT_MAP_CENTER.lng}`;
    const res = await fetch(photonUrl, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const results: PlaceSelection[] = [];
    for (const feature of data.features ?? []) {
      const formatted = formatPhotonFeature(feature);
      if (formatted && !seen.has(formatted.name.toLowerCase())) {
        seen.add(formatted.name.toLowerCase());
        results.push(formatted);
      }
    }
    return results;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    return [];
  }
}

/**
 * Convert map pin (lat, lng) into a human-readable location name.
 */
export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal): Promise<PlaceSelection> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { name?: string; display_name?: string };
      if (data.display_name) {
        const parts = data.display_name.split(',').map((p) => p.trim());
        const shortName = parts.slice(0, 2).join(', ');
        const subtitle = parts.slice(2, 4).join(', ');
        return {
          name: shortName || data.name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          subtitle,
          lat,
          lng,
        };
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
  }

  return {
    name: `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    lat,
    lng,
  };
}
