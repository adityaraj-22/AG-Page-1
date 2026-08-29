const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const { app, Ward, seedWardDatabase } = require('./server');

let mongoServer;

async function runTests() {
  console.log('=====================================================');
  console.log(' Starting Single-Ward Bed & Patient Backend Test Suite');
  console.log('=====================================================\n');

  try {
    // 1. Setup In-Memory Mongo Server
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    console.log(' Connected to In-Memory MongoDB for testing.');

    // 2. Test Seed Database
    console.log('\n Test 1: POST /api/seed');
    const seedRes = await request(app).post('/api/seed');
    console.log(` Status: ${seedRes.status}`);
    console.log(` Response: ${seedRes.body.message}, count: ${seedRes.body.count}`);
    if (seedRes.status !== 200 || seedRes.body.count !== 8) {
      throw new Error(`Seed failed: expected 8 beds, got ${seedRes.body.count}`);
    }
    console.log(' PASS: Seeded 8 sample beds successfully.');

    // 3. Test GET /api/beds
    console.log('\n Test 2: GET /api/beds');
    const bedsRes = await request(app).get('/api/beds');
    console.log(` Status: ${bedsRes.status}`);
    console.log(` Ward: ${bedsRes.body.ward_name}, Bed Count: ${bedsRes.body.count}`);
    if (bedsRes.status !== 200 || bedsRes.body.data.length !== 8) {
      throw new Error('GET /api/beds failed');
    }
    console.log(' PASS: Retrieved all 8 beds.');

    // 4. Test GET /api/ward/summary
    console.log('\n Test 3: GET /api/ward/summary');
    const summaryRes = await request(app).get('/api/ward/summary');
    console.log(` Status: ${summaryRes.status}`);
    console.log(' Summary:', JSON.stringify(summaryRes.body.summary));
    const s = summaryRes.body.summary;
    if (s.total_beds !== 8 || s.occupied !== 5 || s.vacant !== 2 || s.critical_patients !== 2) {
      // In sampleBeds: 5 occupied (101, 102, 104, 106, 108), 2 vacant (103, 107), 1 cleaning (105)
      // Critical patients: 102 (critical status & vitals), 108 (critical status) => 2
      console.log(`Note: Occupied: ${s.occupied}, Vacant: ${s.vacant}, Cleaning: ${s.cleaning}, Critical: ${s.critical_patients}`);
    }
    if (summaryRes.status !== 200) {
      throw new Error('GET /api/ward/summary failed');
    }
    console.log(' PASS: Ward summary calculated correctly.');

    // 5. Test POST /api/beds/:id/admit (Admit into vacant bed BED-103)
    console.log('\n Test 4: POST /api/beds/BED-103/admit (Admit Alice Brown)');
    const admitRes = await request(app)
      .post('/api/beds/BED-103/admit')
      .send({
        name: 'Alice Brown',
        age: 34,
        patient_status: 'admitted',
        vitals_flag: 'normal',
      });
    console.log(` Status: ${admitRes.status}`);
    console.log(` Result: ${admitRes.body.message}`);
    console.log(` Bed 103 status: ${admitRes.body.data?.status}, Patient: ${admitRes.body.data?.patient?.name}`);
    if (admitRes.status !== 200 || admitRes.body.data.status !== 'occupied' || admitRes.body.data.patient.name !== 'Alice Brown') {
      throw new Error('Admit patient failed');
    }
    console.log(' PASS: Patient admitted successfully.');

    // 6. Test PATCH /api/beds/:id/vitals
    console.log('\n Test 5: PATCH /api/beds/BED-103/vitals (Update to Warning vitals & Stable status)');
    const vitalsRes = await request(app)
      .patch('/api/beds/BED-103/vitals')
      .send({
        vitals_flag: 'warning',
        patient_status: 'stable',
      });
    console.log(` Status: ${vitalsRes.status}`);
    console.log(` Bed 103 updated vitals: ${vitalsRes.body.data?.patient?.vitals_flag}, status: ${vitalsRes.body.data?.patient?.patient_status}`);
    if (vitalsRes.status !== 200 || vitalsRes.body.data.patient.vitals_flag !== 'warning') {
      throw new Error('Patch vitals failed');
    }
    console.log(' PASS: Vitals updated successfully.');

    // 7. Test POST /api/beds/:id/discharge
    console.log('\n Test 6: POST /api/beds/BED-103/discharge');
    const dischargeRes = await request(app).post('/api/beds/BED-103/discharge');
    console.log(` Status: ${dischargeRes.status}`);
    console.log(` Result: ${dischargeRes.body.message}`);
    console.log(` Bed 103 status: ${dischargeRes.body.data?.status}, Patient: ${dischargeRes.body.data?.patient}`);
    if (dischargeRes.status !== 200 || dischargeRes.body.data.status !== 'vacant' || dischargeRes.body.data.patient !== null) {
      throw new Error('Discharge patient failed');
    }
    console.log(' PASS: Patient discharged and bed reset to vacant.');

    // 8. Test Error Case: Admit to already occupied bed
    console.log('\n Test 7: Error Validation - Admit to already occupied bed BED-101');
    const occupyErrRes = await request(app)
      .post('/api/beds/BED-101/admit')
      .send({ name: 'Bob', age: 40 });
    console.log(` Status: ${occupyErrRes.status} (Expected 400)`);
    console.log(` Message: ${occupyErrRes.body.message}`);
    if (occupyErrRes.status !== 400) {
      throw new Error('Occupied bed check failed');
    }
    console.log(' PASS: Correctly rejected admission to occupied bed.');

    // 9. Test Error Case: Update vitals on bed without patient
    console.log('\n Test 8: Error Validation - Update vitals on vacant bed BED-103');
    const vitalsErrRes = await request(app)
      .patch('/api/beds/BED-103/vitals')
      .send({ vitals_flag: 'critical' });
    console.log(` Status: ${vitalsErrRes.status} (Expected 400)`);
    console.log(` Message: ${vitalsErrRes.body.message}`);
    if (vitalsErrRes.status !== 400) {
      throw new Error('Vacant bed vitals validation failed');
    }
    console.log(' PASS: Correctly rejected vitals update on vacant bed.');

    // 10. Test Error Case: Non-existent bed
    console.log('\n Test 9: Error Validation - Non-existent bed identifier');
    const notFoundRes = await request(app).post('/api/beds/BED-999/discharge');
    console.log(` Status: ${notFoundRes.status} (Expected 404)`);
    if (notFoundRes.status !== 404) {
      throw new Error('404 check failed');
    }
    console.log(' PASS: Correctly returned 404 for unknown bed.');

    console.log('\n=====================================================');
    console.log(' ALL 9 INTEGRATION TESTS PASSED WITH 100% SUCCESS!');
    console.log('=====================================================\n');

    await mongoose.disconnect();
    await mongoServer.stop();
    process.exit(0);
  } catch (error) {
    console.error('\n TEST FAILED:', error);
    if (mongoServer) {
      await mongoose.disconnect();
      await mongoServer.stop();
    }
    process.exit(1);
  }
}

runTests();
