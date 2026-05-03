import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { JobService } from './job.service';
import { createJobSchema, updateStatusSchema, cancelJobSchema, uploadDocumentSchema } from './job.schema';

export class JobController {
  async create(req: AuthRequest, res: Response) {
    const input = createJobSchema.parse(req.body);
    const service = new JobService(req.user!.tenantId);
    const job = await service.createJob(input, req.user!.userId);

    return res.status(201).json({
      status: 'success',
      data: { job }
    });
  }

  async list(req: AuthRequest, res: Response) {
    const service = new JobService(req.user!.tenantId);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const status = req.query.status as string;
    const customerId = req.query.customerId as string;

    const result = await service.listJobs({ page, limit, status, customerId });
    return res.status(200).json({
      status: 'success',
      ...result
    });
  }

  async getDetail(req: AuthRequest, res: Response) {
    const service = new JobService(req.user!.tenantId);
    const job = await service.getJob(req.params.jobId as string);
    
    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }

  async updateStatus(req: AuthRequest, res: Response) {
    const input = updateStatusSchema.parse(req.body);
    const service = new JobService(req.user!.tenantId);
    const job = await service.updateStatus(req.params.jobId as string, input, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }

  async uploadDocument(req: AuthRequest, res: Response) {
    const { type } = uploadDocumentSchema.parse(req.body);
    const file = (req as any).file; // Assuming multer or similar is used
    if (!file) throw new Error('No file uploaded');

    const service = new JobService(req.user!.tenantId);
    const doc = await service.uploadDocument(req.params.jobId as string, file, type, req.user!.userId);

    return res.status(201).json({
      status: 'success',
      data: { document: doc }
    });
  }

  async getTimeline(req: AuthRequest, res: Response) {
    const service = new JobService(req.user!.tenantId);
    const timeline = await service.getTimeline(req.params.jobId as string);

    return res.status(200).json({
      status: 'success',
      data: { timeline }
    });
  }

  async cancel(req: AuthRequest, res: Response) {
    const { reason } = cancelJobSchema.parse(req.body);
    const service = new JobService(req.user!.tenantId);
    const job = await service.cancelJob(req.params.jobId as string, reason, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { job }
    });
  }
}
