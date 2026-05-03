import { prisma } from './prisma.client';
import { Prisma } from '@prisma/client';

export abstract class BaseRepository {
  public db = prisma;

  constructor(protected tenantId: string) {}

  protected tenantFilter(extra = {}) {
    return {
      tenantId: this.tenantId,
      deletedAt: null,
      ...extra,
    };
  }

  protected async withTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.db.$transaction(fn);
  }
}
