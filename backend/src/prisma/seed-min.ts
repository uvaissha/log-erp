import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding...');
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Demo Logistics LLC',
      slug: 'demo',
      email: 'admin@demo.com',
    },
  });
  console.log('Done');
}

main().catch(console.error).finally(() => prisma.$disconnect());
