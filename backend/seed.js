/**
 * Database seed script.
 * Populates admin, sample turfs, and time slots when collections are empty.
 *
 * Usage: npm run seed
 */

require('dotenv').config();

const mongoose = require('mongoose');
const User = require('./models/User');
const Turf = require('./models/Turf');
const Slot = require('./models/Slot');

const SAMPLE_TURFS = [
  {
    name: 'Victory Sports Turf',
    location: 'Andheri West, Mumbai',
    description:
      'Premium 5-a-side football turf with floodlights, changing rooms, and parking facilities.',
    pricePerHour: 1200,
    images: [],
    isActive: true,
  },
  {
    name: 'Champions Turf',
    location: 'Bandra West, Mumbai',
    description:
      'Spacious turf with high-quality synthetic grass, spectator seating, and LED lighting.',
    pricePerHour: 1500,
    images: [],
    isActive: true,
  },
  {
    name: 'Green Field Arena',
    location: 'Powai, Mumbai',
    description: 'Well-maintained turf ideal for cricket and football. Water and refreshments available.',
    pricePerHour: 1000,
    images: [],
    isActive: true,
  },
];

const DAILY_SLOTS = Array.from({ length: 16 }, (_, i) => {
  const hour = 6 + i;
  return {
    startTime: `${String(hour).padStart(2, '0')}:00`,
    endTime: `${String(hour + 1).padStart(2, '0')}:00`,
  };
});

const DAYS_AHEAD = 7;

function startOfDay(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

async function seedAdmin() {
  const exists = await User.findOne({ role: 'admin' });
  if (exists) {
    console.log('  Admin already exists:', exists.email);
    return exists;
  }

  const admin = await User.create({
    name: 'Admin',
    email: 'admin@turf.com',
    password: 'admin123',
    role: 'admin',
  });

  console.log('  Admin created — email: admin@turf.com, password: admin123');
  return admin;
}

async function seedTurfs() {
  const count = await Turf.countDocuments();
  if (count > 0) {
    console.log(`  Turfs already exist (${count} found)`);
    return Turf.find({ isActive: true });
  }

  const turfs = await Turf.insertMany(SAMPLE_TURFS);
  console.log(`  Created ${turfs.length} sample turfs`);
  return turfs;
}

async function seedSlots(turfs) {
  const today = startOfDay(new Date());
  let created = 0;

  for (const turf of turfs) {
    // Replace unbooked slots so hourly availability is consistent
    await Slot.deleteMany({ turfId: turf._id, isBooked: false });

    for (let day = 0; day < DAYS_AHEAD; day++) {
      const date = new Date(today);
      date.setUTCDate(date.getUTCDate() + day);

      for (const { startTime, endTime } of DAILY_SLOTS) {
        const exists = await Slot.findOne({
          turfId: turf._id,
          date,
          startTime,
          endTime,
        });

        if (!exists) {
          await Slot.create({
            turfId: turf._id,
            date,
            startTime,
            endTime,
            isBooked: false,
          });
          created++;
        }
      }
    }
  }

  console.log(`  Slots ready — ${created} new slot(s) added`);
}

async function run() {
  const dbName = process.env.DB_NAME || 'test';

  console.log('\nSeeding database...\n');

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName,
    serverSelectionTimeoutMS: 15000,
  });

  console.log(`Connected to MongoDB (database: ${dbName})\n`);

  await seedAdmin();
  const turfs = await seedTurfs();
  await seedSlots(turfs);

  console.log('\nSeed complete.\n');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
