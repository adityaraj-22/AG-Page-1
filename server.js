const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ward_dashboard';

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware for debugging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// ==========================================
// Mongoose Schemas & Models
// ==========================================

const PatientSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Patient name is required'],
    trim: true,
  },
  age: {
    type: Number,
    required: [true, 'Patient age is required'],
    min: [0, 'Age cannot be negative'],
  },
  admission_date: {
    type: Date,
    default: Date.now,
  },
  patient_status: {
    type: String,
    enum: {
      values: ['admitted', 'critical', 'stable', 'discharge-ready'],
      message: '{VALUE} is not a valid patient status',
    },
    default: 'admitted',
  },
  vitals_flag: {
    type: String,
    enum: {
      values: ['normal', 'warning', 'critical'],
      message: '{VALUE} is not a valid vitals flag',
    },
    default: 'normal',
  },
}, { _id: true });

const BedSchema = new mongoose.Schema({
  bed_number: {
    type: String,
    required: [true, 'Bed number is required'],
    trim: true,
  },
  status: {
    type: String,
    enum: {
      values: ['vacant', 'occupied', 'cleaning'],
      message: '{VALUE} is not a valid bed status',
    },
    default: 'vacant',
  },
  patient: {
    type: PatientSchema,
    default: null,
  },
}, { _id: true });

const WardSchema = new mongoose.Schema({
  name: {
    type: String,
    default: 'General Ward A',
    trim: true,
  },
  beds: [BedSchema],
}, { timestamps: true });

const Ward = mongoose.model('Ward', WardSchema);

// Helper: Get or initialize default ward
async function getOrCreateWard() {
  let ward = await Ward.findOne();
  if (!ward) {
    ward = await Ward.create({
      name: 'General Ward A',
      beds: [],
    });
  }
  return ward;
}

// Helper: Find bed by id (ObjectId or bed_number string)
function findBedInWard(ward, bedIdentifier) {
  return ward.beds.find((b) => {
    return (
      (b._id && b._id.toString() === bedIdentifier) ||
      b.bed_number.toLowerCase() === bedIdentifier.toLowerCase()
    );
  });
}

// Sample demo seed data for 8 beds
const sampleBeds = [
  {
    bed_number: 'BED-101',
    status: 'occupied',
    patient: {
      name: 'John Doe',
      age: 45,
      admission_date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      patient_status: 'stable',
      vitals_flag: 'normal',
    },
  },
  {
    bed_number: 'BED-102',
    status: 'occupied',
    patient: {
      name: 'Sarah Smith',
      age: 62,
      admission_date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      patient_status: 'critical',
      vitals_flag: 'critical',
    },
  },
  {
    bed_number: 'BED-103',
    status: 'vacant',
    patient: null,
  },
  {
    bed_number: 'BED-104',
    status: 'occupied',
    patient: {
      name: 'David Wilson',
      age: 38,
      admission_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      patient_status: 'admitted',
      vitals_flag: 'warning',
    },
  },
  {
    bed_number: 'BED-105',
    status: 'cleaning',
    patient: null,
  },
  {
    bed_number: 'BED-106',
    status: 'occupied',
    patient: {
      name: 'Elena Rostova',
      age: 74,
      admission_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      patient_status: 'discharge-ready',
      vitals_flag: 'normal',
    },
  },
  {
    bed_number: 'BED-107',
    status: 'vacant',
    patient: null,
  },
  {
    bed_number: 'BED-108',
    status: 'occupied',
    patient: {
      name: 'Michael Chang',
      age: 29,
      admission_date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      patient_status: 'critical',
      vitals_flag: 'warning',
    },
  },
];

// Helper to seed ward data
async function seedWardDatabase() {
  let ward = await Ward.findOne();
  if (ward) {
    ward.beds = sampleBeds;
    await ward.save();
  } else {
    ward = await Ward.create({
      name: 'General Ward A',
      beds: sampleBeds,
    });
  }
  return ward;
}

// ==========================================
// REST API Endpoints
// ==========================================

// Health / Home info route
app.get('/', (req, res) => {
  res.json({
    name: 'Single-Ward Bed & Patient Status Dashboard API',
    status: 'active',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    endpoints: {
      'GET /api/beds': 'Get all beds with patient details',
      'POST /api/beds/:id/admit': 'Admit a patient to a bed',
      'POST /api/beds/:id/discharge': 'Discharge patient and mark bed vacant',
      'PATCH /api/beds/:id/vitals': 'Update patient vitals_flag and/or status',
      'GET /api/ward/summary': 'Get ward occupancy & patient condition summary',
      'POST /api/seed': 'Seed / reset 8 sample beds for demo',
    },
  });
});

/**
 * 1. GET /api/beds — Return all beds with patient info
 */
app.get('/api/beds', async (req, res) => {
  try {
    const ward = await getOrCreateWard();
    return res.status(200).json({
      success: true,
      ward_name: ward.name,
      count: ward.beds.length,
      data: ward.beds,
    });
  } catch (error) {
    console.error('Error fetching beds:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve beds',
      error: error.message,
    });
  }
});

/**
 * 2. POST /api/beds/:id/admit — Admit a patient to a bed
 * Body: { name, age, patient_status?, vitals_flag?, admission_date? }
 */
app.post('/api/beds/:id/admit', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, age, patient_status, vitals_flag, admission_date } = req.body;

    if (!name || age === undefined || age === null) {
      return res.status(400).json({
        success: false,
        message: 'Patient name and age are required for admission',
      });
    }

    const ward = await getOrCreateWard();
    const bed = findBedInWard(ward, id);

    if (!bed) {
      return res.status(404).json({
        success: false,
        message: `Bed with identifier '${id}' not found`,
      });
    }

    if (bed.status === 'occupied') {
      return res.status(400).json({
        success: false,
        message: `Bed ${bed.bed_number} is already occupied by ${bed.patient?.name || 'another patient'}. Discharge first before admitting.`,
      });
    }

    // Set bed to occupied and assign patient details
    bed.status = 'occupied';
    bed.patient = {
      name,
      age: Number(age),
      admission_date: admission_date ? new Date(admission_date) : new Date(),
      patient_status: patient_status || 'admitted',
      vitals_flag: vitals_flag || 'normal',
    };

    await ward.save();

    return res.status(200).json({
      success: true,
      message: `Patient ${name} successfully admitted to bed ${bed.bed_number}`,
      data: bed,
    });
  } catch (error) {
    console.error('Error admitting patient:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to admit patient',
      error: error.message,
    });
  }
});

/**
 * 3. POST /api/beds/:id/discharge — Discharge patient, set bed to vacant
 */
app.post('/api/beds/:id/discharge', async (req, res) => {
  try {
    const { id } = req.params;
    const ward = await getOrCreateWard();
    const bed = findBedInWard(ward, id);

    if (!bed) {
      return res.status(404).json({
        success: false,
        message: `Bed with identifier '${id}' not found`,
      });
    }

    const previousPatientName = bed.patient?.name || 'Patient';

    // Clear patient data and set status to vacant
    bed.patient = null;
    bed.status = 'vacant';

    await ward.save();

    return res.status(200).json({
      success: true,
      message: `${previousPatientName} discharged. Bed ${bed.bed_number} is now vacant.`,
      data: bed,
    });
  } catch (error) {
    console.error('Error discharging patient:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to discharge patient',
      error: error.message,
    });
  }
});

/**
 * 4. PATCH /api/beds/:id/vitals — Update vitals_flag for a patient
 * Body: { vitals_flag: "normal" | "warning" | "critical", patient_status?: string }
 */
app.patch('/api/beds/:id/vitals', async (req, res) => {
  try {
    const { id } = req.params;
    const { vitals_flag, patient_status } = req.body;

    const validVitals = ['normal', 'warning', 'critical'];
    if (vitals_flag && !validVitals.includes(vitals_flag)) {
      return res.status(400).json({
        success: false,
        message: `Invalid vitals_flag. Allowed values: ${validVitals.join(', ')}`,
      });
    }

    const validStatuses = ['admitted', 'critical', 'stable', 'discharge-ready'];
    if (patient_status && !validStatuses.includes(patient_status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid patient_status. Allowed values: ${validStatuses.join(', ')}`,
      });
    }

    if (!vitals_flag && !patient_status) {
      return res.status(400).json({
        success: false,
        message: 'Please provide vitals_flag or patient_status to update',
      });
    }

    const ward = await getOrCreateWard();
    const bed = findBedInWard(ward, id);

    if (!bed) {
      return res.status(404).json({
        success: false,
        message: `Bed with identifier '${id}' not found`,
      });
    }

    if (bed.status !== 'occupied' || !bed.patient) {
      return res.status(400).json({
        success: false,
        message: `Cannot update vitals: Bed ${bed.bed_number} currently has no admitted patient (status: ${bed.status})`,
      });
    }

    if (vitals_flag) {
      bed.patient.vitals_flag = vitals_flag;
    }
    if (patient_status) {
      bed.patient.patient_status = patient_status;
    }

    await ward.save();

    return res.status(200).json({
      success: true,
      message: `Vitals updated for patient ${bed.patient.name} in bed ${bed.bed_number}`,
      data: bed,
    });
  } catch (error) {
    console.error('Error updating vitals:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update vitals',
      error: error.message,
    });
  }
});

/**
 * 5. GET /api/ward/summary — Return counts: total beds, occupied, vacant, critical patients
 */
app.get('/api/ward/summary', async (req, res) => {
  try {
    const ward = await getOrCreateWard();
    const beds = ward.beds || [];

    const total_beds = beds.length;
    const occupied = beds.filter((b) => b.status === 'occupied').length;
    const vacant = beds.filter((b) => b.status === 'vacant').length;
    const cleaning = beds.filter((b) => b.status === 'cleaning').length;

    // Critical patients: occupied beds where patient status is 'critical' OR vitals_flag is 'critical'
    const critical_patients = beds.filter(
      (b) =>
        b.status === 'occupied' &&
        b.patient &&
        (b.patient.patient_status === 'critical' || b.patient.vitals_flag === 'critical')
    ).length;

    return res.status(200).json({
      success: true,
      ward_name: ward.name,
      summary: {
        total_beds,
        occupied,
        vacant,
        cleaning,
        critical_patients,
      },
    });
  } catch (error) {
    console.error('Error getting ward summary:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate ward summary',
      error: error.message,
    });
  }
});

/**
 * Demo helper endpoint: POST /api/seed — Reset / re-seed demo ward data
 */
app.post('/api/seed', async (req, res) => {
  try {
    const ward = await seedWardDatabase();
    return res.status(200).json({
      success: true,
      message: 'Ward successfully seeded with 8 sample beds',
      count: ward.beds.length,
      data: ward.beds,
    });
  } catch (error) {
    console.error('Error seeding ward data:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to seed ward data',
      error: error.message,
    });
  }
});

// Fallback 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.url} not found`,
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: err.message,
  });
});

// Connect to MongoDB and start server if run directly
if (require.main === module) {
  mongoose
    .connect(MONGODB_URI)
    .then(async () => {
      console.log(` Connected to MongoDB at: ${MONGODB_URI}`);
      // Auto seed if empty
      const existingWard = await Ward.findOne();
      if (!existingWard || existingWard.beds.length === 0) {
        console.log(' Database is empty, auto-seeding 8 demo beds...');
        await seedWardDatabase();
        console.log(' Demo beds initialized successfully.');
      }
      app.listen(PORT, () => {
        console.log(` Hospital Ward Dashboard Backend running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error(' MongoDB connection failed:', err.message);
      console.log(' Starting Express server anyway (some DB routes will return 500 until MongoDB is running)...');
      app.listen(PORT, () => {
        console.log(` Hospital Ward Dashboard Backend running on http://localhost:${PORT}`);
      });
    });
}

module.exports = {
  app,
  Ward,
  PatientSchema,
  BedSchema,
  WardSchema,
  sampleBeds,
  seedWardDatabase,
};
