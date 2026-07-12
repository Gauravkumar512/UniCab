import { z } from 'zod';

export const createConnectionSchema = z.object({
  tripId: z.string().min(1),
});

export type CreateConnectionInput = z.infer<typeof createConnectionSchema>;

export const updateConnectionSchema = z.object({
  status: z.enum(['accepted', 'declined']),
});

export type UpdateConnectionInput = z.infer<typeof updateConnectionSchema>;
