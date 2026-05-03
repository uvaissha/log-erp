import { ClearingRepository } from './clearing.repository';
import { UpdateChargesInput } from './clearing.schema';
import { StatusEngine } from '../../shared/services/status.engine';
import { AuditService } from '../../shared/services/audit.service';
import { BadRequestError } from '../../shared/errors/app.error';
import { DocumentType } from '@prisma/client';

export class ClearingService {
  private repository: ClearingRepository;

  constructor(private tenantId: string) {
    this.repository = new ClearingRepository(tenantId);
  }

  async startClearing(jobId: string, userId: string) {
    const job = await this.repository.findJob(jobId);

    if (job.status !== 'PENDING_CLEARANCE') {
      throw BadRequestError(`Job must be in PENDING_CLEARANCE status to start clearing. Current status: ${job.status}`);
    }

    let clearingDetail = job.clearingDetail;
    if (!clearingDetail) {
      clearingDetail = await this.repository.createClearingDetail(jobId);
    }

    StatusEngine.validateTransition(job.status, 'UNDER_CLEARANCE');

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'UNDER_CLEARANCE' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'ClearingDetail',
      entityId: clearingDetail.id,
      action: 'CLEARING_STARTED',
      newValue: { status: 'UNDER_CLEARANCE' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'UNDER_CLEARANCE' }
    });

    return updatedJob;
  }

  async updateCharges(jobId: string, input: UpdateChargesInput, userId: string) {
    const job = await this.repository.findJob(jobId);
    if (!job.clearingDetail) {
      throw BadRequestError('Clearing has not been started for this job.');
    }

    const totalCharges = 
      input.customsDuty + 
      input.portCharges + 
      input.agentFees + 
      input.inspectionFees + 
      input.otherCharges;

    const oldCharges = {
      customsDuty: job.clearingDetail.customsDutyCents,
      portCharges: job.clearingDetail.portChargesCents,
      agentFees: job.clearingDetail.agentFeesCents,
      inspectionFees: job.clearingDetail.inspectionFeesCents,
      otherCharges: job.clearingDetail.otherChargesCents,
      totalCharges: 
        job.clearingDetail.customsDutyCents +
        job.clearingDetail.portChargesCents +
        job.clearingDetail.agentFeesCents +
        job.clearingDetail.inspectionFeesCents +
        job.clearingDetail.otherChargesCents,
    };

    const newCharges = { ...input, totalCharges };

    const updatedDetail = await this.repository.updateCharges(jobId, newCharges);

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'ClearingDetail',
      entityId: job.clearingDetail.id,
      action: 'CHARGES_UPDATED',
      oldValue: oldCharges,
      newValue: newCharges
    });

    return updatedDetail;
  }

  async approveClearance(jobId: string, userId: string) {
    const job = await this.repository.findJob(jobId);

    if (job.status !== 'UNDER_CLEARANCE') {
      throw BadRequestError(`Job must be in UNDER_CLEARANCE status to approve. Current status: ${job.status}`);
    }

    if (!job.clearingDetail) {
      throw BadRequestError('Clearing detail not found.');
    }

    const requiredDocs: DocumentType[] = [
      'BILL_OF_LADING',
      'COMMERCIAL_INVOICE',
      'PACKING_LIST',
      'CUSTOMS_DECLARATION'
    ];

    const missingOrUnverified: string[] = [];

    for (const docType of requiredDocs) {
      const doc = job.documents.find(d => d.type === docType);
      if (!doc) {
        missingOrUnverified.push(`${docType} (Missing)`);
      } else if (!doc.isVerified) {
        missingOrUnverified.push(`${docType} (Unverified)`);
      }
    }

    if (missingOrUnverified.length > 0) {
      throw BadRequestError(`Cannot approve clearance. The following required documents are missing or unverified: ${missingOrUnverified.join(', ')}`);
    }

    StatusEngine.validateTransition(job.status, 'CLEARED');

    await this.repository.approveClearance(jobId, userId);

    const updatedJob = await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'CLEARED' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'ClearingDetail',
      entityId: job.clearingDetail.id,
      action: 'CLEARING_APPROVED',
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'CLEARED' }
    });

    return updatedJob;
  }

  async verifyDocument(docId: string, userId: string) {
    const document = await this.repository.findDocument(docId);

    if (document.isVerified) {
      throw BadRequestError('Document is already verified.');
    }

    const updatedDocument = await this.repository.verifyDocument(docId, userId);

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Document',
      entityId: docId,
      action: 'DOCUMENT_VERIFIED',
    });

    return updatedDocument;
  }

  async getJob(jobId: string) {
    return this.repository.findJob(jobId);
  }
}
