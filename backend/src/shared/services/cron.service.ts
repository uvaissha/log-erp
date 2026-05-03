import cron from 'node-cron';
import { prisma } from '../db/prisma.client';

export class CronService {
  static start() {
    // Run every hour: 0 * * * *
    cron.schedule('0 * * * *', async () => {
      console.log('[CRON] Running overdue container check...');
      try {
        const now = new Date();
        
        // Find containers that are past their return deadline and haven't been returned
        const overdueTrackings = await prisma.returnTracking.findMany({
          where: {
            returnDeadline: { lt: now },
            actualReturnedAt: null,
          },
        });

        console.log(`[CRON] Found ${overdueTrackings.length} potential overdue containers.`);

        for (const rt of overdueTrackings) {
          const diffMs = now.getTime() - (rt.returnDeadline?.getTime() || 0);
          const detentionDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

          await prisma.returnTracking.update({
            where: { id: rt.id },
            data: {
              isOverdue: true,
              detentionDays,
            },
          });
        }

        if (overdueTrackings.length > 0) {
          console.log(`[CRON] Updated ${overdueTrackings.length} containers as overdue.`);
        }
      } catch (error) {
        console.error('[CRON] Error in overdue container check:', error);
      }
    });

    console.log('[CRON] Services started.');
  }
}
