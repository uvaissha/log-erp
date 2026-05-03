import { BaseRepository } from '../../shared/db/base.repository';
import { UpdateChargesInput } from './clearing.schema';

export class ClearingRepository extends BaseRepository {
  
  async findJob(jobId: string) {
    return this.db.job.findFirstOrThrow({
      where: this.tenantFilter({ id: jobId }),
      include: {
        clearingDetail: true,
        documents: true,
      }
    });
  }

  async findClearingDetail(jobId: string) {
    return this.db.clearingDetail.findUnique({
      where: { jobId }
    });
  }

  async createClearingDetail(jobId: string) {
    return this.db.clearingDetail.create({
      data: {
        jobId,
        tenantId: this.tenantId,
      }
    });
  }

  async updateCharges(jobId: string, data: UpdateChargesInput & { totalCharges: number }) {
    return this.db.clearingDetail.update({
      where: { jobId },
      data: {
        customsDutyCents: data.customsDuty,
        portChargesCents: data.portCharges,
        agentFeesCents: data.agentFees,
        inspectionFeesCents: data.inspectionFees,
        otherChargesCents: data.otherCharges,
      },
    });
  }

  async approveClearance(jobId: string, userId: string) {
    return this.db.clearingDetail.update({
      where: { jobId },
      data: {
        // @ts-ignore
        clearedById: userId,
        clearedAt: new Date(),
      }
    });
  }

  async findDocument(docId: string) {
    return this.db.document.findFirstOrThrow({
      where: this.tenantFilter({ id: docId }),
    });
  }

  async verifyDocument(docId: string, userId: string) {
    return this.db.document.update({
      where: { id: docId },
      data: {
        isVerified: true,
        verifiedById: userId,
        verifiedAt: new Date(),
      }
    });
  }
}
