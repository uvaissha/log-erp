export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number,
    public code?: string
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const NotFoundError = (message = 'Resource not found') => new AppError(message, 404, 'NOT_FOUND');
export const ForbiddenError = (message = 'Access denied') => new AppError(message, 403, 'FORBIDDEN');
export const BadRequestError = (message = 'Bad request') => new AppError(message, 400, 'BAD_REQUEST');
export const ConflictError = (message = 'Conflict') => new AppError(message, 409, 'CONFLICT');
export const UnauthorizedError = (message = 'Unauthorized') => new AppError(message, 401, 'UNAUTHORIZED');
