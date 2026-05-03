import { ReturnRepository } from './return.repository';
import { DispatchReturnInput, CompleteReturnInput, CreatePenaltyInput } from './return.schema';
import { StatusEngine } from '../../shared/services/status.engine';
import { AuditService } from '../../shared/services/audit.service';
import { BadRequestError } from '../../shared/errors/app.error';

const DETENTION_RATE_PER_DAY_CENTS = 50000; // AED 500

export class ReturnService {
  private repository: ReturnRepository;

  constructor(private tenantId: string) {
    this.repository = new ReturnRepository(tenantId);
  }

  async initiateReturn(jobId: string, userId: string) {
    const job = await this.repository.findJob(jobId);

    if (job.status !== 'DELIVERED') {
      throw BadRequestError(`Job must be DELIVERED to initiate return. Current status: ${job.status}`);
    }

    if (job.returnTracking) {
      throw BadRequestError('Return tracking already exists for this job.');
    }

    // Get earliest return deadline from job containers
    const deadlines = job.jobContainers
      .map(jc => jc.returnDeadline)
      .filter((d): d is Date => d !== null);
      
    const returnDeadline = deadlines.length > 0 
      ? new Date(Math.min(...deadlines.map(d => d.getTime())))
      : null;

    StatusEngine.validateTransition(job.status, 'RETURN_PENDING');

    const { returnTracking, transportJob } = await this.repository.initiateReturn(jobId, returnDeadline);

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'RETURN_PENDING' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'ReturnTracking',
      entityId: returnTracking.id,
      action: 'RETURN_INITIATED',
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'RETURN_PENDING' }
    });

    return { returnTracking, transportJob, job: updatedJob };
  }

  async dispatchReturn(jobId: string, data: DispatchReturnInput, userId: string) {
    const job = await this.repository.findJob(jobId);

    if (job.status !== 'RETURN_PENDING') {
      throw BadRequestError(`Job must be RETURN_PENDING to dispatch return. Current status: ${job.status}`);
    }

    const transportJob = await this.repository.findReturnTransportJob(jobId);
    if (!transportJob) {
      throw BadRequestError('Return TransportJob not found for this job.');
    }

    StatusEngine.validateTransition(job.status, 'RETURN_IN_TRANSIT');

    const updatedTransportJob = await this.repository.dispatchReturnTransport(transportJob.id, data);

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'RETURN_IN_TRANSIT' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'TransportJob',
      entityId: transportJob.id,
      action: 'RETURN_DISPATCHED',
      newValue: { driverId: data.driverId, vehicleId: data.vehicleId }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'RETURN_IN_TRANSIT' }
    });

    return { transportJob: updatedTransportJob, job: updatedJob };
  }

  async completeReturn(jobId: string, data: CompleteReturnInput, userId: string) {
    const job = await this.repository.findJob(jobId);

    if (job.status !== 'RETURN_IN_TRANSIT') {
      throw BadRequestError(`Job must be RETURN_IN_TRANSIT to complete return. Current status: ${job.status}`);
    }

    const returnTracking = job.returnTracking;
    if (!returnTracking) {
      throw BadRequestError('Return tracking not found for this job.');
    }

    const transportJob = await this.repository.findReturnTransportJob(jobId);
    if (transportJob) {
      const now = new Date();
      // @ts-ignore
      await this.repository.db.transportJob.update({
        where: { id: transportJob.id },
        data: { status: 'COMPLETED', arrivedAt: now, completedAt: now }
      });
    }

    // Step 1: Calculate detention
    const now = new Date();
    let detentionDays = 0;
    if (returnTracking.returnDeadline) {
      const diffMs = now.getTime() - returnTracking.returnDeadline.getTime();
      detentionDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }

    // Step 2: Damage check
    if (data.condition === 'DAMAGED') {
      const hasDamagePenalty = returnTracking.penalties.some(p => p.type === 'DAMAGE');
      if (!hasDamagePenalty) {
        throw BadRequestError('Container marked DAMAGED. Create a DAMAGE penalty first before completing return.');
      }
    }

    // Step 3: Update return tracking
    const updatedReturnTracking = await this.repository.completeReturnTracking(
      returnTracking.id,
      now,
      detentionDays,
      data
    );

    // Step 4: Auto-create detention penalty if needed
    if (detentionDays > 0) {
      await this.repository.createPenalty(returnTracking.id, {
        type: 'DETENTION',
        amountCents: detentionDays * DETENTION_RATE_PER_DAY_CENTS,
        reason: `Late return: ${detentionDays} day(s) overdue`
      }, detentionDays);
    }

    // Step 5: Status transition
    StatusEngine.validateTransition(job.status, 'RETURNED');

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'RETURNED' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'ReturnTracking',
      entityId: returnTracking.id,
      action: 'RETURN_COMPLETED',
      newValue: { detentionDays, condition: data.condition }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'RETURNED' }
    });

    return { returnTracking: updatedReturnTracking, job: updatedJob };
  }

  async getOverdueReturns() {
    return this.repository.getOverdueReturns();
  }

  async createPenalty(jobId: string, data: CreatePenaltyInput, userId: string) {
    const job = await this.repository.findJob(jobId);
    if (!job.returnTracking) {
      throw BadRequestError('Return tracking not found for this job.');
    }

    const penalty = await this.repository.createPenalty(job.returnTracking.id, data);

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'ReturnTracking',
      entityId: job.returnTracking.id,
      action: 'PENALTY_CREATED',
      newValue: { type: penalty.type, amountCents: penalty.amountCents }
    });

    return penalty;
  }

  async getJob(jobId: string) {
    return this.repository.findJob(jobId);
  }
}
