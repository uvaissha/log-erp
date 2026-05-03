import { z } from 'zod';
import { ContainerCondition, PenaltyType } from '@prisma/client';

export const dispatchReturnSchema = z.object({
  driverId: z.string().uuid('Invalid driver ID'),
  vehicleId: z.string().uuid('Invalid vehicle ID'),
});

export const completeReturnSchema = z.object({
  condition: z.nativeEnum(ContainerCondition, {
    message: 'Invalid container condition',
  }),
  conditionNotes: z.string().optional(),
});

export const createPenaltySchema = z.object({
  type: z.nativeEnum(PenaltyType, {
    message: 'Invalid penalty type',
  }),
  amountCents: z.number().int().positive('Amount must be a positive integer'),
  reason: z.string().optional(),
});

export type DispatchReturnInput = z.infer<typeof dispatchReturnSchema>;
export type CompleteReturnInput = z.infer<typeof completeReturnSchema>;
export type CreatePenaltyInput = z.infer<typeof createPenaltySchema>;
