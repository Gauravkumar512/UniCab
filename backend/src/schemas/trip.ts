import { z } from 'zod';

export const locationSchema = z
  .string()
  .trim()
  .min(2, 'Location must be at least 2 characters')
  .max(200, 'Location must be at most 200 characters');

const latitudeSchema = z.coerce.number().min(-90, 'Invalid latitude').max(90, 'Invalid latitude');
const longitudeSchema = z.coerce.number().min(-180, 'Invalid longitude').max(180, 'Invalid longitude');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export const createTripSchema = z
  .object({
    fromLocation: locationSchema,
    toLocation: locationSchema,
    fromLat: latitudeSchema.optional(),
    fromLng: longitudeSchema.optional(),
    toLat: latitudeSchema.optional(),
    toLng: longitudeSchema.optional(),
    travelAt: z.coerce.date(),
  })
  .refine((data) => data.fromLocation.toLowerCase() !== data.toLocation.toLowerCase(), {
    message: 'fromLocation and toLocation must be different',
    path: ['toLocation'],
  })
  .refine(
    (data) => {
      if (
        data.fromLat !== undefined &&
        data.fromLng !== undefined &&
        data.toLat !== undefined &&
        data.toLng !== undefined
      ) {
        return haversineKm(data.fromLat, data.fromLng, data.toLat, data.toLng) >= 0.1;
      }
      return true;
    },
    {
      message: 'Pickup and drop-off locations are too close to each other',
      path: ['toLocation'],
    }
  )
  .refine((data) => data.travelAt.getTime() > Date.now(), {
    message: 'travelAt must be in the future',
    path: ['travelAt'],
  })
  .refine((data) => data.travelAt.getTime() <= Date.now() + SEVEN_DAYS_MS, {
    message: 'travelAt must be within the next 7 days',
    path: ['travelAt'],
  });

export type CreateTripInput = z.infer<typeof createTripSchema>;

export const searchTripsSchema = z.object({
  fromLocation: locationSchema,
  toLocation: locationSchema,
  fromLat: latitudeSchema.optional(),
  fromLng: longitudeSchema.optional(),
  toLat: latitudeSchema.optional(),
  toLng: longitudeSchema.optional(),
  radiusKm: z.coerce.number().min(0.5).max(50).default(5),
  travelAt: z.coerce.date(),
});

export type SearchTripsInput = z.infer<typeof searchTripsSchema>;
