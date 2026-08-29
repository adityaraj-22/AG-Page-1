# Single-Ward Bed & Patient Status Dashboard Backend MVP

A lightweight, robust Node.js + Express + MongoDB/Mongoose backend designed for a Single-Ward Bed & Patient Status Dashboard.

## Features & Schema

- **Ward & Bed Schema**: Single ward containing an array of Beds.
  - **Bed**: `bed_number` (String), `status` (`"vacant"` | `"occupied"` | `"cleaning"`), `patient` (embedded object or null).
  - **Patient**: `name` (String), `age` (Number), `admission_date` (Date), `patient_status` (`"admitted"` | `"critical"` | `"stable"` | `"discharge-ready"`), `vitals_flag` (`"normal"` | `"warning"` | `"critical"`).
- **CORS Enabled**: Ready for frontend integration (React, Vue, Vite, etc.).
- **Automatic / Standalone Seeding**: Populates 8 sample beds with mixed patient conditions and vitals.
- **Flexible Bed Lookup**: Endpoints accept either Mongoose `_id` or `bed_number` (e.g., `BED-101`).

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
Defaults to `PORT=5000` and `MONGODB_URI=mongodb://localhost:27017/ward_dashboard`. Modify `.env` if needed.

### 3. Seed Database
```bash
npm run seed
```

### 4. Start Server
```bash
# Production mode
npm start

# Development watch mode
npm run dev
```

---

## REST API Documentation

### Base URL
`http://localhost:5000`

---

### 1. Get All Beds
- **Endpoint**: `GET /api/beds`
- **Description**: Returns all beds with their current statuses and embedded patient info.
- **Example Response**:
```json
{
  "success": true,
  "ward_name": "General Ward A",
  "count": 8,
  "data": [
    {
      "_id": "673f1a2b...",
      "bed_number": "BED-101",
      "status": "occupied",
      "patient": {
        "_id": "673f1a2c...",
        "name": "John Doe",
        "age": 45,
        "admission_date": "2026-08-26T06:14:00.000Z",
        "patient_status": "stable",
        "vitals_flag": "normal"
      }
    },
    {
      "_id": "673f1a2d...",
      "bed_number": "BED-103",
      "status": "vacant",
      "patient": null
    }
  ]
}
```

---

### 2. Admit a Patient to a Bed
- **Endpoint**: `POST /api/beds/:id/admit`
- **Params**: `:id` can be the bed's `_id` or `bed_number` (e.g., `BED-103`).
- **Request Body**:
```json
{
  "name": "Emily Watson",
  "age": 52,
  "patient_status": "admitted",
  "vitals_flag": "normal"
}
```
- **Example Response**:
```json
{
  "success": true,
  "message": "Patient Emily Watson successfully admitted to bed BED-103",
  "data": {
    "_id": "673f1a2d...",
    "bed_number": "BED-103",
    "status": "occupied",
    "patient": {
      "name": "Emily Watson",
      "age": 52,
      "admission_date": "2026-08-29T06:20:00.000Z",
      "patient_status": "admitted",
      "vitals_flag": "normal"
    }
  }
}
```

---

### 3. Discharge a Patient
- **Endpoint**: `POST /api/beds/:id/discharge`
- **Params**: `:id` can be the bed's `_id` or `bed_number` (e.g., `BED-101`).
- **Description**: Discharges the patient, clears patient details, and sets the bed status to `vacant`.
- **Example Response**:
```json
{
  "success": true,
  "message": "John Doe discharged. Bed BED-101 is now vacant.",
  "data": {
    "_id": "673f1a2b...",
    "bed_number": "BED-101",
    "status": "vacant",
    "patient": null
  }
}
```

---

### 4. Update Patient Vitals & Status
- **Endpoint**: `PATCH /api/beds/:id/vitals`
- **Params**: `:id` can be the bed's `_id` or `bed_number`.
- **Request Body**:
```json
{
  "vitals_flag": "critical",
  "patient_status": "critical"
}
```
- **Example Response**:
```json
{
  "success": true,
  "message": "Vitals updated for patient Sarah Smith in bed BED-102",
  "data": {
    "_id": "673f1a2b...",
    "bed_number": "BED-102",
    "status": "occupied",
    "patient": {
      "name": "Sarah Smith",
      "age": 62,
      "admission_date": "2026-08-28T06:14:00.000Z",
      "patient_status": "critical",
      "vitals_flag": "critical"
    }
  }
}
```

---

### 5. Get Ward Summary
- **Endpoint**: `GET /api/ward/summary`
- **Description**: Returns occupancy numbers and critical patient counts.
- **Example Response**:
```json
{
  "success": true,
  "ward_name": "General Ward A",
  "summary": {
    "total_beds": 8,
    "occupied": 4,
    "vacant": 3,
    "cleaning": 1,
    "critical_patients": 2
  }
}
```

---

### 6. Reset / Seed Demo Data via HTTP
- **Endpoint**: `POST /api/seed`
- **Description**: Re-populates the database with the 8 sample demo beds.
