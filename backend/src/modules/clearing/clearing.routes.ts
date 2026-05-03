import { Router } from 'express';
import { ClearingController } from './clearing.controller';
import { authenticate } from '../../shared/middleware/auth.middleware';
import { requireRoles } from '../../shared/middleware/role.guard';

const router = Router();
const controller = new ClearingController();

router.use(authenticate);

// All clearing endpoints require ADMIN or CLEARING_STAFF
router.use(requireRoles('ADMIN', 'CLEARING_STAFF'));

router.post('/jobs/:jobId/start', controller.start.bind(controller));
router.patch('/jobs/:jobId/charges', controller.updateCharges.bind(controller));
router.patch('/jobs/:jobId/approve', controller.approve.bind(controller));
router.get('/jobs/:jobId', controller.getJob.bind(controller));
router.patch('/documents/:docId/verify', controller.verifyDocument.bind(controller));

export default router;
