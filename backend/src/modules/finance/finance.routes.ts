import { Router } from 'express';
import { FinanceController } from './finance.controller';
import { authenticate } from '../../shared/middleware/auth.middleware';
import { requireRoles } from '../../shared/middleware/role.guard';

const router = Router();
const controller = new FinanceController();

router.use(authenticate);
router.use(requireRoles('ADMIN', 'FINANCE_STAFF'));

router.get('/reports/summary', controller.getFinancialSummary.bind(controller));
router.get('/invoices/outstanding', controller.getOutstandingInvoices.bind(controller));

router.post('/jobs/:jobId/invoice', controller.generateInvoice.bind(controller));

router.get('/invoices/:invoiceId', controller.getInvoice.bind(controller));
router.patch('/invoices/:invoiceId/send', controller.sendInvoice.bind(controller));
router.post('/invoices/:invoiceId/payments', controller.recordPayment.bind(controller));
router.get('/invoices/:invoiceId/payments', controller.getInvoicePayments.bind(controller));

export default router;
