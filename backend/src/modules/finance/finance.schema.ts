import { z } from 'zod';
import { PaymentMethod } from '@prisma/client';

export const createPaymentSchema = z.object({
  amountCents: z.number().int().positive('Payment amount must be greater than zero'),
  method: z.nativeEnum(PaymentMethod, {
    message: 'Invalid payment method',
  }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
