import { Router } from 'express';
import { JobController } from './job.controller';
import { authenticate } from '../../shared/middleware/auth.middleware';
import { requireRoles } from '../../shared/middleware/role.guard';
import multer from 'multer';

const router = Router();
const ctrl = new JobController();
const upload = multer({ storage: multer.memoryStorage() });

router.use(authenticate);

router.post('/', requireRoles('ADMIN', 'CLEARING_STAFF'), ctrl.create);
router.get('/', ctrl.list);
router.get('/:jobId', ctrl.getDetail);
router.patch('/:jobId/status', requireRoles('ADMIN', 'CLEARING_STAFF', 'TRANSPORT_STAFF'), ctrl.updateStatus);
router.post('/:jobId/documents', upload.single('file'), ctrl.uploadDocument);
router.get('/:jobId/timeline', ctrl.getTimeline);
router.patch('/:jobId/cancel', requireRoles('ADMIN'), ctrl.cancel);

export default router;
