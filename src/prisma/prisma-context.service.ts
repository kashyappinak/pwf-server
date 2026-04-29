import { AsyncLocalStorage } from 'async_hooks';

interface PrismaContext {
  userId?: string;
}

class PrismaContextService {
  private readonly asyncLocalStorage = new AsyncLocalStorage<PrismaContext>();

  run<T>(context: PrismaContext, callback: () => T): T {
    return this.asyncLocalStorage.run(context, callback);
  }

  getUserId(): string | undefined {
    const context = this.asyncLocalStorage.getStore();
    return context?.userId;
  }

  setUserId(userId: string | undefined): void {
    const context = this.asyncLocalStorage.getStore();
    if (context) {
      context.userId = userId;
    }
  }

  runWithUser<T>(
    userId: string | undefined,
    callback: () => T | Promise<T>,
  ): T | Promise<T> {
    return this.asyncLocalStorage.run({ userId }, callback);
  }
}

export const prismaContextService = new PrismaContextService();
