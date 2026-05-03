import * as dotenv from 'dotenv';
import path from 'path';

// Load env at the very top
dotenv.config({ path: path.join(__dirname, '../../.env') });

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');

  // 1. Create a default tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Demo Logistics LLC',
      slug: 'demo',
    },
  });

  console.log(`Tenant created: ${tenant.name}`);

  // 2. Create one user per role
  const password = await bcrypt.hash('Password123!', 10);
  const roles = [
    { email: 'admin@demo.com', role: 'ADMIN', first: 'Admin', last: 'User' },
    { email: 'clearing@demo.com', role: 'CLEARING_STAFF', first: 'Clearing', last: 'Staff' },
    { email: 'transport@demo.com', role: 'TRANSPORT_STAFF', first: 'Transport', last: 'Staff' },
    { email: 'finance@demo.com', role: 'FINANCE_STAFF', first: 'Finance', last: 'Staff' },
    { email: 'customer@demo.com', role: 'CUSTOMER', first: 'Demo', last: 'Customer' },
  ];

  for (const u of roles) {
    await prisma.user.upsert({
      where: {
        tenantId_email: {
          tenantId: tenant.id,
          email: u.email,
        },
      },
      update: { password },
      create: {
        email: u.email,
        password,
        firstName: u.first,
        lastName: u.last,
        role: u.role as any,
        tenantId: tenant.id,
      },
    });
    console.log(`User created: ${u.email} (${u.role})`);
  }

  // 3. Create 2 sample drivers and 2 vehicles
  const drivers = [
    { firstName: 'John', lastName: 'Doe', licenseNo: 'DL12345' },
    { firstName: 'Jane', lastName: 'Smith', licenseNo: 'DL67890' },
  ];

  for (const d of drivers) {
    await prisma.driver.create({
      data: {
        ...d,
        tenantId: tenant.id,
        isActive: true,
      },
    });
    console.log(`Driver created: ${d.firstName} ${d.lastName}`);
  }

  const vehicles = [
    { plateNumber: 'DXB-1001', type: 'Heavy Truck' },
    { plateNumber: 'DXB-2002', type: 'Light Pickup' },
  ];

  for (const v of vehicles) {
    await prisma.vehicle.upsert({
      where: {
        tenantId_plateNumber: {
          tenantId: tenant.id,
          plateNumber: v.plateNumber,
        },
      },
      update: {},
      create: {
        ...v,
        tenantId: tenant.id,
        isActive: true,
      },
    });
    console.log(`Vehicle created: ${v.plateNumber}`);
  }

  console.log(