import { Router } from 'express';
import { ReturnController } from './return.controller';
import { authenticate } from '../../shared/middleware/auth.middleware';
import { requireRoles } from '../../shared/middleware/role.guard';

const router = Router();
const controller = new ReturnController();

router.use(authenticate);
router.use(requireRoles('ADMIN', 'TRANSPORT_STAFF', 'CLEARING_STAFF'));

router.get('/overdue', controller.getOverdue.bind(controller));
router.get('/jobs/:jobId', controller.getJob.bind(controller));
router.post('/jobs/:jobId/initiate', controller.initiate.bind(controller));
router.patch('/jobs/:jobId/dispatch', controller.dispatchReturn.bind(controller));
router.patch('/jobs/:jobId/complete', controller.complete.bind(controller));
router.post('/jobs/:jobId/penalty', controller.createPenalty.bind(controller));

export default router;
