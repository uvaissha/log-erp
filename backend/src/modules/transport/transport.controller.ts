import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { TransportService } from './transport.service';
import { assignJobSchema, createDriverSchema, createVehicleSchema } from './transport.schema';

export class TransportController {
  
  async assign(req: AuthRequest, res: Response) {
    const input = assignJobSchema.parse(req.body);
    const service = new TransportService(req.user!.tenantId);
    const transportJob = await service.assignJob(req.params.jobId as string, input, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { transportJob }
    });
  }

  async dispatchJob(req: AuthRequest, res: Response) {
    const service = new TransportService(req.user!.tenantId);
    const transportJob = await service.dispatchJob(req.params.id as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { transportJob }
    });
  }

  async inTransit(req: AuthRequest, res: Response) {
    const service = new TransportService(req.user!.tenantId);
    const transportJob = await service.markInTransit(req.params.id as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { transportJob }
    });
  }

  async deliver(req: AuthRequest, res: Response) {
    const service = new TransportService(req.user!.tenantId);
    const transportJob = await service.deliverJob(req.params.id as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { transportJob }
    });
  }

  async listDrivers(req: AuthRequest, res: Response) {
    const service = new TransportService(req.user!.tenantId);
    const drivers = await service.listDrivers();

    return res.status(200).json({
      status: 'success',
      data: { drivers }
    });
  }

  async listVehicles(req: AuthRequest, res: Response) {
    const service = new TransportService(req.user!.tenantId);
    const vehicles = await service.listVehicles();

    return res.status(200).json({
      status: 'success',
      data: { vehicles }
    });
  }

  async createDriver(req: AuthRequest, res: Response) {
    const input = createDriverSchema.parse(req.body);
    const service = new TransportService(req.user!.tenantId);
    const driver = await service.createDriver(input);

    return res.status(201).json({
      status: 'success',
      data: { driver }
    });
  }

  async createVehicle(req: AuthRequest, res: Response) {
    const input = createVehicleSchema.parse(req.body);
    const service = new TransportService(req.user!.tenantId);
    const vehicle = await service.createVehicle(input);

    return res.status(201).json({
      status: 'success',
      data: { vehicle }
    });
  }

  async getDriverJobs(req: AuthRequest, res: Response) {
    const service = new TransportService(req.user!.tenantId);
    const jobs = await service.getDriverJobs(req.params.driverId as string);

    return res.status(200).json({
      status: 'success',
      data: { jobs }
    });
  }
}
