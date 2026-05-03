import { prisma } from '../db/prisma.client';

export interface AuditLogParams {
  tenantId: string;
  userId: string;
  entityType: 'Job' | 'Invoice' | 'TransportJob' | 'ReturnTracking' | 'ClearingDetail' | 'Payment' | 'Document';
  entityId: string;
  action: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  ipAddress?: string;
}

export class AuditService {
  static async log(params: AuditLogParams): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          tenantId: params.tenantId,
          userId: params.userId,
          entityType: params.entityType,
          entityId: params.entityId,
          action: params.action,
          oldValue: params.oldValue as any,
          newValue: params.newValue as any,
          ipAddress: params.ipAddress,
        },
      });
    } catch (error) {
      console.error('AuditService failure:', error);
    }
  }
}
