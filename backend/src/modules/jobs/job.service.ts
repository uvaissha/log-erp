import { JobRepository } from './job.repository';
import { CreateJobInput, UpdateStatusInput, CancelJobInput } from './job.schema';
import { StatusEngine } from '../../shared/services/status.engine';
import { AuditService } from '../../shared/services/audit.service';
import { StorageService } from '../../shared/services/storage.service';
import { NotificationService } from '../../shared/services/notification.service';
import { BadRequestError, ForbiddenError } from '../../shared/errors/app.error';
import { JobStatus, DocumentType } from '@prisma/client';

export class JobService {
  private repository: JobRepository;

  constructor(private tenantId: string) {
    this.repository = new JobRepository(tenantId);
  }

  async createJob(input: CreateJobInput, userId: string) {
    const year = new Date().getFullYear();
    const sequence = await this.repository.getNextSequence(year);
    const jobNumber = `JOB-${year}-${String(sequence).padStart(5, '0')}`;

    const job = await this.repository.createJobWithRelations({
      job: {
        jobNumber,
        tenant: { connect: { id: this.tenantId } },
        status: 'CREATED',
        notes: input.notes,
        customerId: input.customerId
      },
      shipment: {
        blNumber: input.shipment.blNumber,
        originPort: input.shipment.originPort,
        destinationPort: input.shipment.destinationPort,
        vesselName: input.shipment.vesselName,
        arrivalDate: input.shipment.arrivalDate ? new Date(input.shipment.arrivalDate) : undefined,
        customerName: input.shipment.customerName,
        customerEmail: input.shipment.customerEmail,
        customerPhone: input.shipment.customerPhone,
        tenant: { connect: { id: this.tenantId } }
      } as any,
      containers: input.containers.map(c => ({
        ...c,
        returnDeadline: c.returnDeadline ? new Date(c.returnDeadline) : undefined
      }))
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: job.id,
      action: 'JOB_CREATED',
      newValue: { jobNumber, status: 'CREATED' }
    });

    return job;
  }

  async updateStatus(jobId: string, input: UpdateStatusInput, userId: string) {
    const job = await this.repository.findById(jobId);
    
    // R5: System-set statuses cannot be set via endpoint
    const systemStatuses: JobStatus[] = ['INVOICED', 'PAID', 'CLOSED'];
    if (systemStatuses.includes(input.status)) {
      throw BadRequestError(`Status ${input.status} is managed by the system and cannot be set manually`);
    }

    StatusEngine.validateTransition(job.status, input.status);

    // R8: Container damage rule
    if (input.status === 'RETURNED') {
      const returnTracking = job.returnTracking;
      if (returnTracking?.condition === 'DAMAGED') {
        const hasDamagePenalty = returnTracking.penalties.some((p: any) => p.type === 'DAMAGE');
        if (!hasDamagePenalty) {
          throw BadRequestError('Cannot mark as RETURNED with DAMAGED condition unless a DAMAGE penalty is recorded');
        }
      }
    }

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: input.status }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: input.status, notes: input.notes }
    });

    // Send notification for key status changes
    const notificationStatuses: JobStatus[] = ['DELIVERED', 'RETURNED', 'INVOICED', 'CLEARED'];
    if (notificationStatuses.includes(input.status)) {
      const fullJob = await this.repository.findById(jobId);
      if (fullJob.shipment?.customerEmail) {
        NotificationService.sendStatusChangeEmail(fullJob, input.status, fullJob.shipment.customerEmail).catch(console.error);
      }
    }

    return updatedJob;
  }

  async uploadDocument(jobId: string, file: any, type: DocumentType, userId: string) {
    const job = await this.repository.findById(jobId);
    
    const fileUrl = await StorageService.upload(file.buffer, file.originalname, file.mimetype);

    const doc = await this.repository.db.document.create({
      data: {
        jobId,
        tenantId: this.tenantId,
        type,
        fileUrl,
        isVerified: false
      }
    });

    // Check for auto-transition to PENDING_CLEARANCE
    // Required: BILL_OF_LADING, COMMERCIAL_INVOICE, PACKING_LIST, CUSTOMS_DECLARATION
    const requiredTypes: DocumentType[] = [
      'BILL_OF_LADING', 
      'COMMERCIAL_INVOICE', 
      'PACKING_LIST', 
      'CUSTOMS_DECLARATION'
    ];
    
    const currentDocs = await this.repository.db.document.findMany({
      where: { jobId, tenantId: this.tenantId }
    });
    
    const presentTypes = new Set(currentDocs.map(d => d.type));
    const allRequiredPresent = requiredTypes.every(t => presentTypes.has(t));

    if (allRequiredPresent && job.status === 'CREATED') {
      await this.updateStatus(jobId, { status: 'PENDING_CLEARANCE' }, 'SYSTEM');
    }

    return doc;
  }

  async cancelJob(jobId: string, reason: string, userId: string) {
    const job = await this.repository.findById(jobId);

    if (job.status === 'CLOSED' || job.status === 'CANCELLED') {
      throw BadRequestError(`Cannot cancel a job that is already ${job.status}`);
    }

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { 
        status: 'CANCELLED',
        notes: `Cancelled by user. Reason: ${reason}`,
        deletedAt: new Date() // Context says set deletedAt on jobs/users for soft delete
      }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'JOB_CANCELLED',
      newValue: { status: 'CANCELLED', reason }
    });

    return updatedJob;
  }

  async getTimeline(jobId: string) {
    return this.repository.getAuditTrail(jobId);
  }

  async listJobs(params: any) {
    return this.repository.findMany(params);
  }

  async getJob(jobId: string) {
    return this.repository.findById(jobId);
  }
}
