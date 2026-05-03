import { BaseRepository } from '../../shared/db/base.repository';
import { DispatchReturnInput, CompleteReturnInput, CreatePenaltyInput } from './return.schema';

export class ReturnRepository extends BaseRepository {
  
  async findJob(jobId: string) {
    return this.db.job.findFirstOrThrow({
      where: this.tenantFilter({ id: jobId }),
      include: {
        jobContainers: true,
        returnTracking: {
          include: {
            penalties: true,
          }
        },
        transportJobs: {
          where: { type: 'RETURN' }
        }
      }
    });
  }

  async initiateReturn(jobId: string, returnDeadline: Date | null) {
    return this.withTransaction(async (tx) => {
      const returnTracking = await tx.returnTracking.create({
        data: {
          jobId,
          tenantId: this.tenantId,
          returnDeadline,
          isOverdue: false,
          detentionDays: 0,
        }
      });

      const transportJob = await tx.transportJob.create({
        data: {
          jobId,
          tenantId: this.tenantId,
          type: 'RETURN',
          status: 'SCHEDULED',
        }
      });

      return { returnTracking, transportJob };
    });
  }

  async findReturnTracking(jobId: string) {
    return this.db.returnTracking.findUniqueOrThrow({
      where: { jobId },
      include: {
        penalties: true,
      }
    });
  }

  async findReturnTransportJob(jobId: string) {
    return this.db.transportJob.findFirst({
      where: this.tenantFilter({ jobId, type: 'RETURN' }),
      orderBy: { createdAt: 'desc' }
    });
  }

  async dispatchReturnTransport(transportJobId: string, data: DispatchReturnInput) {
    // @ts-ignore
    return this.db.transportJob.update({
      where: { id: transportJobId },
      data: {
        driverId: data.driverId,
        vehicleId: data.vehicleId,
        status: 'DISPATCHED',
        dispatchedAt: new Date(),
      }
    });
  }

  async completeReturnTracking(id: string, actualReturnedAt: Date, detentionDays: number, data: CompleteReturnInput) {
    return this.db.returnTracking.update({
      where: { id },
      data: {
        actualReturnedAt,
        detentionDays,
        isOverdue: detentionDays > 0,
        condition: data.condition,
        conditionNotes: data.conditionNotes,
      }
    });
  }

  async createPenalty(returnTrackingId: string, data: CreatePenaltyInput, daysOverdue?: number) {
    return this.db.penalty.create({
      data: {
        tenantId: this.tenantId,
        returnTrackingId,
        type: data.type,
        amountCents: data.amountCents,
        reason: data.reason,
        daysOverdue,
      }
    });
  }

  async getOverdueReturns() {
    return this.db.returnTracking.findMany({
      where: this.tenantFilter({
        returnDeadline: {
          lt: new Date(),
        },
        actualReturnedAt: null,
      }),
      include: {
        job: {
          include: {
            jobContainers: {
              include: {
                container: true
              }
            }
          }
        }
      },
      orderBy: { returnDeadline: 'asc' }
    });
  }
}
