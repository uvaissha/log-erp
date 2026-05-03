import { BaseRepository } from '../../shared/db/base.repository';
import { Job, Prisma } from '@prisma/client';
import { NotFoundError } from '../../shared/errors/app.error';

export class JobRepository extends BaseRepository {
  async findById(id: string): Promise<any> {
    const job = await this.db.job.findFirst({
      where: this.tenantFilter({ id }),
      include: {
        shipment: true,
        jobContainers: {
          include: { container: true }
        },
        documents: true,
        clearingDetail: true,
        transportJobs: {
          include: { driver: true, vehicle: true }
        },
        returnTracking: {
          include: { penalties: true }
        },
        invoice: {
          include: { payments: true }
        }
      }
    });

    if (!job) throw NotFoundError('Job not found');
    return job;
  }

  async findMany(params: {
    page: number;
    limit: number;
    status?: string;
    customerId?: string;
  }) {
    const { page, limit, status, customerId } = params;
    const skip = (page - 1) * limit;

    const where = this.tenantFilter({
      ...(status && { status: status as any }),
      ...(customerId && { customerId })
    });

    const [total, data] = await Promise.all([
      this.db.job.count({ where }),
      this.db.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { shipment: true }
      })
    ]);

    return {
      data,
      meta: {
        total,
        page,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getNextSequence(year: number): Promise<number> {
    const sequence = await this.db.jobSequence.upsert({
      where: {
        tenantId_year: {
          tenantId: this.tenantId,
          year
        }
      },
      update: { counter: { increment: 1 } },
      create: {
        tenantId: this.tenantId,
        year,
        counter: 1
      }
    });
    return sequence.counter;
  }

  async createJobWithRelations(data: {
    job: Prisma.JobCreateInput;
    shipment: Prisma.ShipmentCreateWithoutJobInput;
    containers: Array<{
      containerNumber: string;
      size: any;
      type: any;
      returnDeadline?: Date;
    }>;
  }) {
    return this.db.$transaction(async (tx) => {
      // 1. Create Job
      const job = await tx.job.create({ data: data.job });

      // 2. Create Shipment
      await tx.shipment.create({
        data: {
          blNumber: data.shipment.blNumber,
          originPort: data.shipment.originPort,
          destinationPort: data.shipment.destinationPort,
          vesselName: data.shipment.vesselName,
          arrivalDate: data.shipment.arrivalDate,
          customerName: (data.shipment as any).customerName,
          customerEmail: (data.shipment as any).customerEmail,
          customerPhone: (data.shipment as any).customerPhone,
          job: { connect: { id: job.id } },
          tenant: { connect: { id: this.tenantId } }
        }
      });

      // 3. Handle Containers
      for (const c of data.containers) {
        const container = await tx.container.upsert({
          where: {
            tenantId_containerNumber: {
              tenantId: this.tenantId,
              containerNumber: c.containerNumber
            }
          },
          update: {},
          create: {
            containerNumber: c.containerNumber,
            size: c.size,
            type: c.type,
            tenant: { connect: { id: this.tenantId } }
          }
        });

        await tx.jobContainer.create({
          data: {
            job: { connect: { id: job.id } },
            container: { connect: { id: container.id } },
            tenant: { connect: { id: this.tenantId } },
            returnDeadline: c.returnDeadline
          }
        });
      }

      return job;
    });
  }

  async getAuditTrail(jobId: string) {
    // Get IDs of all related entities for comprehensive timeline
    const job = await this.db.job.findUnique({
      where: { id: jobId },
      include: {
        clearingDetail: true,
        transportJobs: true,
        returnTracking: true,
        invoice: true
      }
    });

    if (!job) return [];

    const entityIds = [
      jobId,
      job.clearingDetail?.id,
      ...(job.transportJobs?.map(tj => tj.id) || []),
      job.returnTracking?.id,
      job.invoice?.id
    ].filter(Boolean) as string[];

    return this.db.auditLog.findMany({
      where: {
        tenantId: this.tenantId,
        entityId: { in: entityIds }
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
