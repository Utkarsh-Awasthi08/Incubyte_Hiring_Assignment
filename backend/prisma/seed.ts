import bcrypt from 'bcrypt';
import '../src/config/env';
import { prisma } from '../src/config/prisma';

const SALT_ROUNDS = 10;

const daysFromNow = (days: number, hourUtc: number): Date => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
};

async function main(): Promise<void> {
  const adminPasswordHash = await bcrypt.hash('AdminPass123!', SALT_ROUNDS);
  const userPasswordHash = await bcrypt.hash('UserPass123!', SALT_ROUNDS);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@stagepass.com' },
    update: {
      name: 'StagePass Admin',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
    create: {
      name: 'StagePass Admin',
      email: 'admin@stagepass.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@stagepass.com' },
    update: {
      name: 'Alex Rivera',
      passwordHash: userPasswordHash,
      role: 'USER',
    },
    create: {
      name: 'Alex Rivera',
      email: 'user@stagepass.com',
      passwordHash: userPasswordHash,
      role: 'USER',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'CONC-101',
      name: 'Midnight Neon Symphony',
      venue: 'Beacon Grand Arena, New York',
      category: 'concert',
      dateTime: daysFromNow(7, 19),
      ticketPrice: 89.5,
      seatsAvailable: 140,
    },
    {
      eventCode: 'CONF-202',
      name: 'Global Cloud & AI Summit',
      venue: 'Moscone West Convention Center, SF',
      category: 'conference',
      dateTime: daysFromNow(14, 9),
      ticketPrice: 249.0,
      seatsAvailable: 320,
    },
    {
      eventCode: 'SPRT-303',
      name: 'Championship Finals Night',
      venue: 'Metro Olympic Stadium, Chicago',
      category: 'sports',
      dateTime: daysFromNow(21, 18),
      ticketPrice: 120.0,
      seatsAvailable: 8,
    },
    {
      eventCode: 'THTR-404',
      name: 'The Glass Clockwork',
      venue: 'Royal Lyric Playhouse, Boston',
      category: 'theatre',
      dateTime: daysFromNow(28, 20),
      ticketPrice: 65.0,
      seatsAvailable: 45,
    },
    {
      eventCode: 'CONC-505',
      name: 'Acoustic Sessions Under the Stars',
      venue: 'Red Rocks Amphitheatre, Denver',
      category: 'concert',
      dateTime: daysFromNow(35, 20),
      ticketPrice: 110.0,
      seatsAvailable: 0,
    },
    {
      eventCode: 'CONF-606',
      name: 'Craftsmanship & TDD Symposium',
      venue: 'Austin Innovation Hub, Austin',
      category: 'conference',
      dateTime: daysFromNow(45, 10),
      ticketPrice: 149.99,
      seatsAvailable: 95,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: event,
      create: event,
    });
  }

  console.log('Seed completed successfully:');
  console.log(`- Admin: ${admin.email} / AdminPass123! (role: ${admin.role})`);
  console.log(`- User:  ${user.email} / UserPass123! (role: ${user.role})`);
  console.log(`- Events seeded: ${sampleEvents.length}`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
