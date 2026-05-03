import { Router } from 'express';
import { TransportController } from './transport.controller';
import { authenticate } from '../../shared/middleware/auth.middleware';
import { requireRoles } from '../../shared/middleware/role.guard';

const router = Router();
const controller = new TransportController();

router.use(authenticate);
router.use(requireRoles('ADMIN', 'TRANSPORT_STAFF'));

router.post('/jobs/:jobId/assign', controller.assign.bind(controller));
router.patch('/transport-jobs/:id/dispatch', controller.dispatchJob.bind(controller));
router.patch('/transport-jobs/:id/in-transit', controller.inTransit.bind(controller));
router.patch('/transport-jobs/:id/deliver', controller.deliver.bind(controller));

router.get('/drivers', controller.listDrivers.bind(controller));
router.post('/drivers', controller.createDriver.bind(controller));
router.get('/drivers/:driverId/jobs', controller.getDriverJobs.bind(controller));

router.get('/vehicles', controller.listVehicles.bind(controller));
router.post('/vehicles', controller.createVehicle.bind(controller));

export default router;
