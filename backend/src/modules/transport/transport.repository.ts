import { BaseRepository } from '../../shared/db/base.repository';
import { AssignJobInput, CreateDriverInput, CreateVehicleInput } from './transport.schema';

export class TransportRepository extends BaseRepository {
  
  async findDriver(driverId: string) {
    return this.db.driver.findFirst({
      where: this.tenantFilter({ id: driverId, isActive: true }),
    });
  }

  async findVehicle(vehicleId: string) {
    return this.db.vehicle.findFirst({
      where: this.tenantFilter({ id: vehicleId, isActive: true }),
    });
  }

  async listDrivers() {
    return this.db.driver.findMany({
      where: this.tenantFilter({ isActive: true }),
      orderBy: { createdAt: 'desc' },
    });
  }

  async listVehicles() {
    return this.db.vehicle.findMany({
      where: this.tenantFilter({ isActive: true }),
      orderBy: { createdAt: 'desc' },
    });
  }

  async createDriver(data: CreateDriverInput) {
    return this.db.driver.create({
      data: {
        ...data,
        tenantId: this.tenantId,
      }
    });
  }

  async createVehicle(data: CreateVehicleInput) {
    return this.db.vehicle.create({
      data: {
        ...data,
        tenantId: this.tenantId,
      }
    });
  }

  async findJob(jobId: string) {
    return this.db.job.findFirstOrThrow({
      where: this.tenantFilter({ id: jobId }),
    });
  }

  async createTransportJob(jobId: string, data: AssignJobInput) {
    return this.db.transportJob.create({
      data: {
        jobId,
        tenantId: this.tenantId,
        driverId: data.driverId,
        vehicleId: data.vehicleId,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined,
        origin: data.origin,
        destination: data.destination,
        type: 'DELIVERY',
        status: 'SCHEDULED',
      }
    });
  }

  async findTransportJob(id: string) {
    return this.db.transportJob.findFirstOrThrow({
      where: this.tenantFilter({ id }),
      include: { job: true },
    });
  }

  async updateTransportJobStatus(id: string, status: 'DISPATCHED' | 'IN_TRANSIT' | 'COMPLETED', dates: { dispatchedAt?: Date; arrivedAt?: Date; completedAt?: Date }) {
    // @ts-ignore
    return this.db.transportJob.update({
      where: { id },
      data: {
        status,
        ...dates,
      }
    });
  }

  async findDriverJobs(driverId: string) {
    return this.db.transportJob.findMany({
      where: this.tenantFilter({ driverId }),
      include: { job: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
