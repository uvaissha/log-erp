import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { ReturnService } from './return.service';
import { dispatchReturnSchema, completeReturnSchema, createPenaltySchema } from './return.schema';

export class ReturnController {
  
  async initiate(req: AuthRequest, res: Response) {
    const service = new ReturnService(req.user!.tenantId);
    const result = await service.initiateReturn(req.params.jobId as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: result
    });
  }

  async dispatchReturn(req: AuthRequest, res: Response) {
    const input = dispatchReturnSchema.parse(req.body);
    const service = new ReturnService(req.user!.tenantId);
    const result = await service.dispatchReturn(req.params.jobId as string, input, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: result
    });
  }

  async complete(req: AuthRequest, res: Response) {
    const input = completeReturnSchema.parse(req.body);
    const service = new ReturnService(req.user!.tenantId);
    const result = await service.completeReturn(req.params.jobId as string, input, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: result
    });
  }

  async getJob(req: AuthRequest, res: Response) {
    const service = new ReturnService(req.user!.tenantId);
    const job = await service.getJob(req.params.jobId as string);

    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }

  async getOverdue(req: AuthRequest, res: Response) {
    const service = new ReturnService(req.user!.tenantId);
    const overdue = await service.getOverdueReturns();

    return res.status(200).json({
      status: 'success',
      data: { overdue }
    });
  }

  async createPenalty(req: AuthRequest, res: Response) {
    const input = createPenaltySchema.parse(req.body);
    const service = new ReturnService(req.user!.tenantId);
    const penalty = await service.createPenalty(req.params.jobId as string, input, req.user!.userId);

    return res.status(201).json({
      status: 'success',
      data: { penalty }
    });
  }
}
