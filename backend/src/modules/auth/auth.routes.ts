import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authenticate } from '../../shared/middleware/auth.middleware';
import { requireRoles } from '../../shared/middleware/role.guard';

const router = Router();
const ctrl = new AuthController();

router.post('/login', ctrl.login);
router.get('/me', authenticate, ctrl.me);
router.patch('/change-password', authenticate, ctrl.changePassword);

// Registration requires ADMIN role as per Section 10
router.post('/register', authenticate, requireRoles('ADMIN'), ctrl.register);

export default router;
