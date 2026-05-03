import { z } from 'zod';

export const assignJobSchema = z.object({
  driverId: z.string().uuid('Invalid driver ID'),
  vehicleId: z.string().uuid('Invalid vehicle ID'),
  scheduledAt: z.string().datetime().optional(),
  origin: z.string().min(1, 'Origin is required'),
  destination: z.string().min(1, 'Destination is required'),
});

export const createDriverSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: z.string().optional(),
  licenseNo: z.string().optional(),
});

export const createVehicleSchema = z.object({
  plateNumber: z.string().min(1, 'Plate number is required'),
  type: z.string().optional(),
});

export type AssignJobInput = z.infer<typeof assignJobSchema>;
export type CreateDriverInput = z.infer<typeof createDriverSchema>;
export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
