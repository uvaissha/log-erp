import { TransportRepository } from './transport.repository';
import { AssignJobInput, CreateDriverInput, CreateVehicleInput } from './transport.schema';
import { StatusEngine } from '../../shared/services/status.engine';
import { AuditService } from '../../shared/services/audit.service';
import { BadRequestError } from '../../shared/errors/app.error';

export class TransportService {
  private repository: TransportRepository;

  constructor(private tenantId: string) {
    this.repository = new TransportRepository(tenantId);
  }

  async assignJob(jobId: string, data: AssignJobInput, userId: string) {
    const job = await this.repository.findJob(jobId);

    if (job.status !== 'CLEARED') {
      throw BadRequestError(`Job must be CLEARED to assign transport. Current status: ${job.status}`);
    }

    const driver = await this.repository.findDriver(data.driverId);
    if (!driver) {
      throw BadRequestError('Driver not found or is inactive');
    }

    const vehicle = await this.repository.findVehicle(data.vehicleId);
    if (!vehicle) {
      throw BadRequestError('Vehicle not found or is inactive');
    }

    StatusEngine.validateTransition(job.status, 'READY_FOR_DISPATCH');

    const transportJob = await this.repository.createTransportJob(jobId, data);

    await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'READY_FOR_DISPATCH' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'TransportJob',
      entityId: transportJob.id,
      action: 'DRIVER_ASSIGNED',
      newValue: { driverId: driver.id, vehicleId: vehicle.id }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'READY_FOR_DISPATCH' }
    });

    return transportJob;
  }

  async dispatchJob(id: string, userId: string) {
    const transportJob = await this.repository.findTransportJob(id);
    const parentJob = transportJob.job;

    if (transportJob.status !== 'SCHEDULED') {
      throw BadRequestError(`TransportJob must be SCHEDULED to dispatch. Current status: ${transportJob.status}`);
    }

    StatusEngine.validateTransition(parentJob.status, 'DISPATCHED');

    const updatedTransportJob = await this.repository.updateTransportJobStatus(id, 'DISPATCHED', { dispatchedAt: new Date() });

    await this.repository.db.job.update({
      where: { id: parentJob.id },
      data: { status: 'DISPATCHED' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'TransportJob',
      entityId: id,
      action: 'TRANSPORT_DISPATCHED',
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: parentJob.id,
      action: 'STATUS_CHANGED',
      oldValue: { status: parentJob.status },
      newValue: { status: 'DISPATCHED' }
    });

    return updatedTransportJob;
  }

  async markInTransit(id: string, userId: string) {
    const transportJob = await this.repository.findTransportJob(id);
    const parentJob = transportJob.job;

    if (transportJob.status !== 'DISPATCHED') {
      throw BadRequestError(`TransportJob must be DISPATCHED to mark in-transit. Current status: ${transportJob.status}`);
    }

    StatusEngine.validateTransition(parentJob.status, 'IN_TRANSIT');

    const updatedTransportJob = await this.repository.updateTransportJobStatus(id, 'IN_TRANSIT', {});

    await this.repository.db.job.update({
      where: { id: parentJob.id },
      data: { status: 'IN_TRANSIT' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'TransportJob',
      entityId: id,
      action: 'IN_TRANSIT_CONFIRMED',
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: parentJob.id,
      action: 'STATUS_CHANGED',
      oldValue: { status: parentJob.status },
      newValue: { status: 'IN_TRANSIT' }
    });

    return updatedTransportJob;
  }

  async deliverJob(id: string, userId: string) {
    const transportJob = await this.repository.findTransportJob(id);
    const parentJob = transportJob.job;

    if (transportJob.status !== 'IN_TRANSIT') {
      throw BadRequestError(`TransportJob must be IN_TRANSIT to deliver. Current status: ${transportJob.status}`);
    }

    StatusEngine.validateTransition(parentJob.status, 'DELIVERED');

    const now = new Date();
    const updatedTransportJob = await this.repository.updateTransportJobStatus(id, 'COMPLETED', { arrivedAt: now, completedAt: now });

    await this.repository.db.job.update({
      where: { id: parentJob.id },
      data: { status: 'DELIVERED' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'TransportJob',
      entityId: id,
      action: 'DELIVERY_CONFIRMED',
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: parentJob.id,
      action: 'STATUS_CHANGED',
      oldValue: { status: parentJob.status },
      newValue: { status: 'DELIVERED' }
    });

    return updatedTransportJob;
  }

  async createDriver(data: CreateDriverInput) {
    return this.repository.createDriver(data);
  }

  async createVehicle(data: CreateVehicleInput) {
    return this.repository.createVehicle(data);
  }

  async listDrivers() {
    return this.repository.listDrivers();
  }

  async listVehicles() {
    return this.repository.listVehicles();
  }

  async getDriverJobs(driverId: string) {
    return this.repository.findDriverJobs(driverId);
  }
}
