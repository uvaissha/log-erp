import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { AuthService } from './auth.service';
import { registerSchema, loginSchema, changePasswordSchema } from './auth.schema';

export class AuthController {
  async register(req: AuthRequest, res: Response) {
    const input = registerSchema.parse(req.body);
    const service = new AuthService(req.user!.tenantId);
    const user = await service.register(input, req.user!.userId);
    
    return res.status(201).json({
      status: 'success',
      data: { user }
    });
  }

  async login(req: AuthRequest, res: Response) {
    const input = loginSchema.parse(req.body);
    // Login doesn't have a tenant context yet, we use a "root" or temporary context or handle it in service
    const service = new AuthService('SYSTEM'); 
    const result = await service.login(input);

    return res.status(200).json({
      status: 'success',
      data: result
    });
  }

  async me(req: AuthRequest, res: Response) {
    const service = new AuthService(req.user!.tenantId);
    const user = await service.getCurrentUser(req.user!.userId);

    return res.status(200).json({
      status: 'success',
      data: { user }
    });
  }

  async changePassword(req: AuthRequest, res: Response) {
    const input = changePasswordSchema.parse(req.body);
    const service = new AuthService(req.user!.tenantId);
    await service.changePassword(req.user!.userId, input);

    return res.status(200).json({
      status: 'success',
      message: 'Password updated successfully'
    });
  }
}
