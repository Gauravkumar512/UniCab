import { z } from 'zod';

export const LOCATIONS = [
  'Campus Main Gate',
  'Railway Station',
  'Airport',
  'Bus Stand',
  'City Mall',
  'Metro Station',
  'Tech Park',
  'Hostel Gate',
  'Main Market',
  'ISBT',
] as const;

export const locationSchema = z.enum(LOCATIONS);

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const createTripSchema = z
  .object({
    fromLocation: locationSchema,
    toLocation: locationSchema,
    travelAt: z.coerce.date(),
  })
  .refine((data) => data.fromLocation !== data.toLocation, {
    message: 'fromLocation and toLocation must be different',
    path: ['toLocation'],
  })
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
  travelAt: z.coerce.date(),
});

export type SearchTripsInput = z.infer<typeof searchTripsSchema>;
