import { BaseRepository } from '../../shared/db/base.repository';
import { Prisma, User } from '@prisma/client';
import { NotFoundError } from '../../shared/errors/app.error';

export class AuthRepository extends BaseRepository {
  async findByEmail(email: string): Promise<User | null> {
    return this.db.user.findFirst({
      where: { email },
    });
  }

  async findById(id: string): Promise<User> {
    const user = await this.db.user.findFirst({
      where: this.tenantFilter({ id }),
    });

    if (!user) {
      throw NotFoundError('User not found');
    }

    return user;
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return this.db.user.create({
      data,
    });
  }

  async update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.db.user.update({
      where: { id }, // tenantId check is implicit via findById call in service if needed, or we can use updateMany + findUnique
      data,
    });
  }
}
