import { z } from 'zod';
import { JobStatus, ContainerSize, ContainerType, DocumentType } from '@prisma/client';

export const createJobSchema = z.object({
  shipment: z.object({
    blNumber: z.string().min(1),
    originPort: z.string().optional(),
    destinationPort: z.string().optional(),
    vesselName: z.string().optional(),
    arrivalDate: z.string().datetime().optional(),
    customerName: z.string().optional(),
    customerEmail: z.string().email().optional(),
    customerPhone: z.string().optional(),
  }),
  containers: z.array(z.object({
    containerNumber: z.string().min(1),
    size: z.nativeEnum(ContainerSize),
    type: z.nativeEnum(ContainerType),
    returnDeadline: z.string().datetime().optional(),
  })).min(1),
  customerId: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export const updateStatusSchema = z.object({
  status: z.nativeEnum(JobStatus),
  notes: z.string().optional(),
});

export const cancelJobSchema = z.object({
  reason: z.string().min(5),
});

export const uploadDocumentSchema = z.object({
  type: z.nativeEnum(DocumentType),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
export type CancelJobInput = z.infer<typeof cancelJobSchema>;
