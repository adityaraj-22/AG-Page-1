const mongoose = require('mongoose');
require('dotenv').config();
const { Ward, sampleBeds, seedWardDatabase } = require('./server');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ward_dashboard';

async function runSeed() {
  try {
    console.log(`Connecting to MongoDB at: ${MONGODB_URI}`);
    await mongoose.connect(MONGODB_URI);
    console.log(' Connected to MongoDB.');

    console.log(' Seeding 8 sample beds into single ward...');
    const ward = await seedWardDatabase();

    console.log('\n=========================================');
    console.log(` SUCCESS! Ward "${ward.name}" seeded with ${ward.beds.length} beds.`);
    console.log('=========================================');
    
    ward.beds.forEach((bed, index) => {
      const patientInfo = bed.patient
        ? `[${bed.patient.name}, ${bed.patient.age}yo, Status: ${bed.patient.patient_status}, Vitals: ${bed.patient.vitals_flag}]`
        : 'None';
      console.log(`${index + 1}. Bed: ${bed.bed_number.padEnd(8)} | Status: ${bed.status.padEnd(9)} | Patient: ${patientInfo}`);
    });

    console.log('=========================================\n');
    await mongoose.disconnect();
    console.log(' Disconnected from MongoDB. Seed complete.');
    process.exit(0);
  } catch (error) {
    console.error(' Seeding failed:', error);
    process.exit(1);
  }
}

runSeed();
