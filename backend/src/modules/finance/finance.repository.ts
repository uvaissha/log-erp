import { BaseRepository } from '../../shared/db/base.repository';
import { CreatePaymentInput } from './finance.schema';
import { InvoiceStatus } from '@prisma/client';

export class FinanceRepository extends BaseRepository {
  
  async findJobForInvoicing(jobId: string) {
    return this.db.job.findFirstOrThrow({
      where: this.tenantFilter({ id: jobId }),
      include: {
        clearingDetail: true,
        transportJobs: true,
        returnTracking: {
          include: {
            penalties: {
              where: { invoiceId: null }
            }
          }
        },
        invoice: true,
      }
    });
  }

  async getNextInvoiceSequence() {
    const count = await this.db.invoice.count({
      where: { tenantId: this.tenantId }
    });
    return count + 1;
  }

  async createInvoice(jobId: string, invoiceData: any, penaltyIds: string[]) {
    return this.withTransaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          ...invoiceData,
          tenantId: this.tenantId,
          jobId,
        }
      });

      if (penaltyIds.length > 0) {
        await tx.penalty.updateMany({
          where: {
            id: { in: penaltyIds },
            tenantId: this.tenantId,
          },
          data: { invoiceId: invoice.id }
        });
      }

      return invoice;
    });
  }

  async findInvoice(id: string) {
    return this.db.invoice.findFirstOrThrow({
      where: this.tenantFilter({ id }),
      include: {
        job: true,
      }
    });
  }

  async updateInvoiceStatus(id: string, status: InvoiceStatus, sentAt?: Date) {
    return this.db.invoice.update({
      where: { id },
      data: { status, ...(sentAt && { sentAt }) }
    });
  }

  async recordPayment(invoiceId: string, data: CreatePaymentInput, newPaidCents: number, newBalanceCents: number, newStatus: InvoiceStatus) {
    return this.withTransaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          ...data,
          tenantId: this.tenantId,
          invoiceId,
          paidAt: new Date(),
        }
      });

      const invoice = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          paidCents: newPaidCents,
          balanceCents: newBalanceCents,
          status: newStatus,
        },
        include: { job: true }
      });

      return { payment, invoice };
    });
  }

  async getInvoicePayments(invoiceId: string) {
    return this.db.payment.findMany({
      where: this.tenantFilter({ invoiceId }),
      orderBy: { createdAt: 'desc' }
    });
  }

  async getOutstandingInvoices() {
    return this.db.invoice.findMany({
      where: this.tenantFilter({
        status: { in: ['DRAFT', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'] }
      }),
      include: { job: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getFinancialSummary() {
    const results = await this.db.invoice.groupBy({
      by: ['status'],
      where: { tenantId: this.tenantId },
      _sum: {
        paidCents: true,
        balanceCents: true,
      },
      _count: {
        id: true,
      }
    });

    let totalRevenue = 0;
    let totalOutstanding = 0;

    const breakdown = results.map(r => {
      totalRevenue += r._sum.paidCents || 0;
      totalOutstanding += r._sum.balanceCents || 0;
      return {
        status: r.status,
        count: r._count.id,
        paidCents: r._sum.paidCents || 0,
        balanceCents: r._sum.balanceCents || 0,
      };
    });

    return { totalRevenue, totalOutstanding, breakdown };
  }
}
