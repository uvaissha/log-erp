import { z } from 'zod';

export const updateChargesSchema = z.object({
  customsDuty: z.number().int().nonnegative('Customs duty must be a positive integer or zero'),
  portCharges: z.number().int().nonnegative('Port charges must be a positive integer or zero'),
  agentFees: z.number().int().nonnegative('Agent fees must be a positive integer or zero'),
  inspectionFees: z.number().int().nonnegative('Inspection fees must be a positive integer or zero'),
  otherCharges: z.number().int().nonnegative('Other charges must be a positive integer or zero'),
});

export type UpdateChargesInput = z.infer<typeof updateChargesSchema>;
