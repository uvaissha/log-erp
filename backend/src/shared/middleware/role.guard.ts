import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware';
import { ForbiddenError } from '../errors/app.error';
import { Role } from '@prisma/client';

export const requireRoles = (...allowedRoles: Role[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw ForbiddenError('Not authenticated');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw ForbiddenError('Insufficient permissions');
    }

    next();
  };
};
