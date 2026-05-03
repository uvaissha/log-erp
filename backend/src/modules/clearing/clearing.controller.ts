import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { ClearingService } from './clearing.service';
import { updateChargesSchema } from './clearing.schema';

export class ClearingController {
  
  async start(req: AuthRequest, res: Response) {
    const service = new ClearingService(req.user!.tenantId);
    const job = await service.startClearing(req.params.jobId as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }

  async updateCharges(req: AuthRequest, res: Response) {
    const input = updateChargesSchema.parse(req.body);
    const service = new ClearingService(req.user!.tenantId);
    const clearingDetail = await service.updateCharges(req.params.jobId as string, input, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { clearingDetail }
    });
  }

  async approve(req: AuthRequest, res: Response) {
    const service = new ClearingService(req.user!.tenantId);
    const job = await service.approveClearance(req.params.jobId as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }

  async verifyDocument(req: AuthRequest, res: Response) {
    const service = new ClearingService(req.user!.tenantId);
    const document = await service.verifyDocument(req.params.docId as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { document }
    });
  }

  async getJob(req: AuthRequest, res: Response) {
    const service = new ClearingService(req.user!.tenantId);
    const job = await service.getJob(req.params.jobId as string);

    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }
}
