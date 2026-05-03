import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { FinanceService } from './finance.service';
import { createPaymentSchema } from './finance.schema';

export class FinanceController {
  
  async generateInvoice(req: AuthRequest, res: Response) {
    const service = new FinanceService(req.user!.tenantId);
    const invoice = await service.generateInvoice(req.params.jobId as string, req.user!.userId);

    return res.status(201).json({
      status: 'success',
      data: { invoice }
    });
  }

  async getInvoice(req: AuthRequest, res: Response) {
    const service = new FinanceService(req.user!.tenantId);
    const invoice = await service.getInvoice(req.params.invoiceId as string);

    return res.status(200).json({
      status: 'success',
      data: { invoice }
    });
  }

  async sendInvoice(req: AuthRequest, res: Response) {
    const service = new FinanceService(req.user!.tenantId);
    const invoice = await service.sendInvoice(req.params.invoiceId as string, req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { invoice }
    });
  }

  async recordPayment(req: AuthRequest, res: Response) {
    const input = createPaymentSchema.parse(req.body);
    const service = new FinanceService(req.user!.tenantId);
    const result = await service.recordPayment(req.params.invoiceId as string, input, req.user!.userId);

    return res.status(201).json({
      status: 'success',
      data: result
    });
  }

  async getInvoicePayments(req: AuthRequest, res: Response) {
    const service = new FinanceService(req.user!.tenantId);
    const payments = await service.getInvoicePayments(req.params.invoiceId as string);

    return res.status(200).json({
      status: 'success',
      data: { payments }
    });
  }

  async getOutstandingInvoices(req: AuthRequest, res: Response) {
    const service = new FinanceService(req.user!.tenantId);
    const invoices = await service.getOutstandingInvoices();

    return res.status(200).json({
      status: 'success',
      data: { invoices }
    });
  }

  async getFinancialSummary(req: AuthRequest, res: Response) {
    const service = new FinanceService(req.user!.tenantId);
    const summary = await service.getFinancialSummary();

    return res.status(200).json({
      status: 'success',
      data: summary
    });
  }
}
