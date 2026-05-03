import { FinanceRepository } from './finance.repository';
import { CreatePaymentInput } from './finance.schema';
import { StatusEngine } from '../../shared/services/status.engine';
import { AuditService } from '../../shared/services/audit.service';
import { BadRequestError, ConflictError } from '../../shared/errors/app.error';

const TRANSPORT_FLAT_RATE_CENTS = 100000; // AED 1000 per transport leg
const VAT_RATE = 0.05;

export class FinanceService {
  private repository: FinanceRepository;

  constructor(private tenantId: string) {
    this.repository = new FinanceRepository(tenantId);
  }

  async generateInvoice(jobId: string, userId: string) {
    const job = await this.repository.findJobForInvoicing(jobId);

    if (job.status !== 'RETURNED') {
      throw BadRequestError(`Job must be RETURNED to generate an invoice. Current status: ${job.status}`);
    }

    if (job.invoice) {
      throw ConflictError('An invoice already exists for this job.');
    }

    if (!job.clearingDetail) {
      throw BadRequestError('Cannot generate invoice without clearing details.');
    }

    const clearingChargesCents = 
      job.clearingDetail.customsDutyCents +
      job.clearingDetail.portChargesCents +
      job.clearingDetail.agentFeesCents +
      job.clearingDetail.inspectionFeesCents;
    
    const otherChargesCents = job.clearingDetail.otherChargesCents;

    // Fixed rate * number of transport legs
    const transportChargesCents = job.transportJobs.length * TRANSPORT_FLAT_RATE_CENTS;

    let penaltiesCents = 0;
    let penaltyIds: string[] = [];
    if (job.returnTracking && job.returnTracking.penalties) {
      penaltiesCents = job.returnTracking.penalties.reduce((sum, p) => sum + p.amountCents, 0);
      penaltyIds = job.returnTracking.penalties.map(p => p.id);
    }

    const subtotal = clearingChargesCents + transportChargesCents + penaltiesCents + otherChargesCents;
    const taxCents = Math.round(subtotal * VAT_RATE);
    const totalCents = subtotal + taxCents;

    const currentYear = new Date().getFullYear();
    const seq = await this.repository.getNextInvoiceSequence();
    const invoiceNumber = `INV-${currentYear}-${seq.toString().padStart(5, '0')}`;

    const invoiceData = {
      invoiceNumber,
      status: 'DRAFT',
      clearingChargesCents,
      transportChargesCents,
      penaltiesCents,
      otherChargesCents,
      taxCents,
      totalCents,
      balanceCents: totalCents,
      paidCents: 0,
    };

    StatusEngine.validateTransition(job.status, 'INVOICED');

    const invoice = await this.repository.createInvoice(jobId, invoiceData, penaltyIds);

    await this.repository.db.job.update({
      where: { id: jobId },
      data: { status: 'INVOICED' }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Invoice',
      entityId: invoice.id,
      action: 'INVOICE_GENERATED',
      newValue: { invoiceNumber, totalCents }
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: jobId,
      action: 'STATUS_CHANGED',
      oldValue: { status: job.status },
      newValue: { status: 'INVOICED' }
    });

    return invoice;
  }

  async sendInvoice(invoiceId: string, userId: string) {
    const invoice = await this.repository.findInvoice(invoiceId);

    if (invoice.status !== 'DRAFT') {
      throw BadRequestError(`Invoice is already sent or paid. Current status: ${invoice.status}`);
    }

    const updatedInvoice = await this.repository.updateInvoiceStatus(invoiceId, 'SENT', new Date());

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Invoice',
      entityId: invoiceId,
      action: 'INVOICE_SENT'
    });

    return updatedInvoice;
  }

  async recordPayment(invoiceId: string, data: CreatePaymentInput, userId: string) {
    const invoice = await this.repository.findInvoice(invoiceId);

    if (data.amountCents > invoice.balanceCents) {
      throw BadRequestError(`Payment amount (${data.amountCents}) exceeds remaining balance (${invoice.balanceCents})`);
    }

    const newPaidCents = invoice.paidCents + data.amountCents;
    const newBalanceCents = invoice.balanceCents - data.amountCents;
    const isFullyPaid = newBalanceCents === 0;
    const newStatus = isFullyPaid ? 'PAID' : 'PARTIALLY_PAID';

    const { payment, invoice: updatedInvoice } = await this.repository.recordPayment(
      invoiceId, 
      data, 
      newPaidCents, 
      newBalanceCents, 
      newStatus
    );

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Payment',
      entityId: payment.id,
      action: 'PAYMENT_RECORDED',
      newValue: { amountCents: data.amountCents, balanceCents: newBalanceCents }
    });

    if (isFullyPaid) {
      StatusEngine.validateTransition(invoice.job.status, 'PAID');
      
      let finalJobStatus = 'PAID';
      const now = new Date();
      let closedAt = null;

      const canClose = StatusEngine.canClose({
        isDelivered: true, 
        isContainerReturned: true, 
        isFullyPaid: true
      });

      if (canClose) {
        finalJobStatus = 'CLOSED';
        closedAt = now;
      }

      await this.repository.db.job.update({
        where: { id: invoice.jobId },
        data: { 
          status: finalJobStatus as any,
          ...(closedAt && { closedAt }) 
        }
      });

      await AuditService.log({
        tenantId: this.tenantId,
        userId,
        entityType: 'Job',
        entityId: invoice.jobId,
        action: 'STATUS_CHANGED',
        oldValue: { status: invoice.job.status },
        newValue: { status: finalJobStatus }
      });
    }

    return { payment, invoice: updatedInvoice };
  }

  async getInvoice(invoiceId: string) {
    return this.repository.findInvoice(invoiceId);
  }

  async getInvoicePayments(invoiceId: string) {
    return this.repository.getInvoicePayments(invoiceId);
  }

  async getOutstandingInvoices() {
    return this.repository.getOutstandingInvoices();
  }

  async getFinancialSummary() {
    return this.repository.getFinancialSummary();
  }
}
