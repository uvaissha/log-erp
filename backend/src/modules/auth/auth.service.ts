import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AuthRepository } from './auth.repository';
import { RegisterInput, LoginInput, ChangePasswordInput } from './auth.schema';
import { BadRequestError, ConflictError, UnauthorizedError } from '../../shared/errors/app.error';
import { AuditService } from '../../shared/services/audit.service';
import { User } from '@prisma/client';

export class AuthService {
  private repository: AuthRepository;

  constructor(private tenantId: string) {
    this.repository = new AuthRepository(tenantId);
  }

  async register(input: RegisterInput, actorId: string): Promise<User> {
    const existing = await this.repository.findByEmail(input.email);
    if (existing) {
      throw ConflictError('User with this email already exists in your organization');
    }

    const hashedPassword = await bcrypt.hash(input.password, 12);

    const user = await this.repository.create({
      email: input.email,
      password: hashedPassword,
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
      tenant: { connect: { id: input.tenantId } },
    });

    await AuditService.log({
      tenantId: this.tenantId,
      userId: actorId,
      entityType: 'Job', // Using Job as placeholder if User not in entityType list, or we should add User to AuditLogParams
      entityId: user.id,
      action: 'USER_REGISTERED',
      newValue: { email: user.email, role: user.role }
    });

    return user;
  }

  async login(input: LoginInput): Promise<{ token: string; user: Partial<User> }> {
    const user = await this.repository.findByEmail(input.email);
    if (!user) {
      throw UnauthorizedError('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(input.password, user.password);
    if (!isMatch) {
      throw UnauthorizedError('Invalid credentials');
    }

    const token = jwt.sign(
      { userId: user.id, tenantId: user.tenantId, role: user.role, email: user.email },
      process.env.JWT_SECRET as string,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '24h') as any }
    );

    const { password, ...userWithoutPassword } = user;
    return { token, user: userWithoutPassword };
  }

  async getCurrentUser(userId: string): Promise<Partial<User>> {
    const user = await this.repository.findById(userId);
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.repository.findById(userId);

    const isMatch = await bcrypt.compare(input.currentPassword, user.password);
    if (!isMatch) {
      throw BadRequestError('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(input.newPassword, 12);
    await this.repository.update(userId, { password: hashedPassword });

    await AuditService.log({
      tenantId: this.tenantId,
      userId,
      entityType: 'Job',
      entityId: userId,
      action: 'PASSWORD_CHAN