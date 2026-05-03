import app from './app';
import { prisma } from './shared/db/prisma.client';
import { CronService } from './shared/services/cron.service';

const PORT = process.env.PORT || 3000;

async function bootstrap() {
  try {
    // Test database connection
    await prisma.$connect();
    console.log('🚀 Database connected successfully');

    const server = app.listen(PORT, () => {
      console.log(`📡 Server running on http://localhost:${PORT}`);
      CronService.start();
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      console.log('SIGTERM received. Shutting down gracefully...');
      await prisma.$disconnect();
      server.close(() => {
        console.log('Process terminated');
      });
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
