import { JobStatus } from '@prisma/client';
import { BadRequestError } from '../errors/app.error';

const ALLOWED_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  CREATED: ['PENDING_CLEARANCE', 'CANCELLED'],
  PENDING_CLEARANCE: ['UNDER_CLEARANCE', 'CANCELLED'],
  UNDER_CLEARANCE: ['CLEARED', 'PENDING_CLEARANCE', 'CANCELLED'],
  CLEARED: ['READY_FOR_DISPATCH', 'CANCELLED'],
  READY_FOR_DISPATCH: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
  DELIVERED: ['RETURN_PENDING'],
  RETURN_PENDING: ['RETURN_IN_TRANSIT'],
  RETURN_IN_TRANSIT: ['RETURNED'],
  RETURNED: ['INVOICED'],
  INVOICED: ['PAID'],
  PAID: ['CLOSED'],
  CLOSED: [],
  CANCELLED: [],
};

export class StatusEngine {
  static validateTransition(current: JobStatus, next: JobStatus, isSystem = false): void {
    const allowed = ALLOWED_TRANSITIONS[current] || [];
    if (!allowed.includes(next)) {
      throw BadRequestError(`Invalid status transition from ${current} to ${next}`);
    }
  }

  static canClose(params: {
    isDelivered: boolean;
    isContainerReturned: boolean;
    isFullyPaid: boolean;
  }): { canClose: boolean; reasons: string[] } {
    const reasons: string[] = [];
    if (!params.isDelivered) reasons.push('Job must be delivered');
    if (!params.isContainerReturned) reasons.push('Container must be returned');
    if (!params.isFullyPaid) reasons.push('Invoice must be fully paid');

    return {
      canClose: reasons.length === 0,
      reasons,
    };
  }

  static getStatusLabel(status: JobStatus): string {
    return status.replace(/_/g, ' ').toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
