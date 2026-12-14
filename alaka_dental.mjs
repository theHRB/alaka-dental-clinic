import fs from 'fs';
import path from 'path';

const root = process.cwd();

function writeFile(relPath, content) {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content.trimStart(), 'utf8');
  console.log('Created:', relPath);
}

// ============================================================================
// 1. CLIENT (React + Vite + Tailwind v4 + Recharts + Lucide + Axios)
// ============================================================================

writeFile('client/package.json', JSON.stringify({
  name: 'alaka-dental-client',
  private: true,
  version: '1.0.0',
  type: 'module',
  scripts: {
    dev: 'vite',
    build: 'vite build',
    preview: 'vite preview'
  },
  dependencies: {
    axios: '^1.7.7',
    'lucide-react': '^0.453.0',
    react: '^18.3.1',
    'react-dom': '^18.3.1',
    recharts: '^2.13.0'
  },
  devDependencies: {
    '@tailwindcss/vite': '^4.0.0',
    '@vitejs/plugin-react': '^4.3.3',
    tailwindcss: '^4.0.0',
    vite: '^6.0.0'
  }
}, null, 2));

writeFile('client/vite.config.js', `
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true
      }
    }
  }
});
`);

writeFile('client/index.html', `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow, noarchive" />
    <title>Alaka Multi-Speciality Dental Home — Clinical Desk</title>
  </head>
  <body class="bg-slate-50 text-slate-800 antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`);

writeFile('client/public/robots.txt', `
User-agent: *
Disallow: /
`);

writeFile('client/src/index.css', `
@import "tailwindcss";
`);

writeFile('client/src/main.jsx', `
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`);

writeFile('client/src/App.jsx', `
import React from 'react';

export default function App() {
  return (
    <div style={{ padding: 40, fontFamily: 'sans-serif' }}>
      <h2>Alaka Multi-Speciality Dental Home</h2>
      <p>
        Paste the full code from <strong>DentalClinicApp.jsx</strong> into{' '}
        <code>client/src/App.jsx</code> and save to load the complete app!
      </p>
    </div>
  );
}
`);

writeFile('client/src/api.js', `
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('clinic:session-expired'));
    }
    return Promise.reject(error);
  }
);

export const ClinicAPI = {
  login: (identifier, password) => api.post('/auth/login', { identifier, password }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  getCatalog: () => api.get('/catalog').then((r) => r.data),
  searchPatients: (q = '') => api.get('/patients', { params: { q } }).then((r) => r.data),
  checkPhone: (phone) => api.get('/patients/check-phone/' + encodeURIComponent(phone)).then((r) => r.data),
  getPatient: (id) => api.get('/patients/' + id).then((r) => r.data),
  createPatient: (payload) => api.post('/patients', payload).then((r) => r.data),
  updatePatient: (id, payload) => api.put('/patients/' + id, payload).then((r) => r.data),
  getAppointments: (date) => api.get('/appointments', { params: { date } }).then((r) => r.data),
  bookAppointment: (payload) => api.post('/appointments', payload).then((r) => r.data),
  updateAppointmentStatus: (id, status) => api.patch('/appointments/' + id + '/status', { status }).then((r) => r.data),
  getQueue: (date) => api.get('/queue', { params: { date } }).then((r) => r.data),
  addWalkIn: (patientId, notes = '') => api.post('/queue/walk-in', { patientId, notes }).then((r) => r.data),
  updateQueueStatus: (id, status) => api.patch('/queue/' + id + '/status', { status }).then((r) => r.data),
  getVisits: (patientId) => api.get('/visits', { params: patientId ? { patientId } : {} }).then((r) => r.data),
  createVisit: (payload) => api.post('/visits', payload).then((r) => r.data),
  addStaffNote: (visitId, text) => api.post('/visits/' + visitId + '/staff-note', { text }).then((r) => r.data),
  editVisitOwner: (visitId, payload) => api.put('/visits/' + visitId, payload).then((r) => r.data),
  getInvoices: (patientId) => api.get('/billing/invoices', { params: patientId ? { patientId } : {} }).then((r) => r.data),
  createInvoice: (payload) => api.post('/billing/invoices', payload).then((r) => r.data),
  recordPayment: (payload) => api.post('/billing/payments', payload).then((r) => r.data),
  voidPaymentOwner: (paymentId, reason) => api.post('/billing/payments/' + paymentId + '/void', { reason }).then((r) => r.data),
  getRevenue: (start, end) => api.get('/owner/revenue', { params: { start, end } }).then((r) => r.data),
  getEmployees: () => api.get('/owner/employees').then((r) => r.data),
  createEmployee: (payload) => api.post('/owner/employees', payload).then((r) => r.data),
  toggleEmployeeStatus: (id, isActive) => api.patch('/owner/employees/' + id + '/status', { isActive }).then((r) => r.data),
  resetEmployeePassword: (id, newPassword) => api.post('/owner/employees/' + id + '/reset-password', { newPassword }).then((r) => r.data),
  getLogs: (category = 'ALL') => api.get('/owner/logs', { params: { category } }).then((r) => r.data),
  updateSettings: (payload) => api.put('/owner/settings', payload).then((r) => r.data)
};

export default api;
`);

// ============================================================================
// 2. DATABASE (MySQL 8.0 Schema + Alaka Multi-Speciality Dental Home Seed)
// ============================================================================

writeFile('database/schema.sql', `
CREATE DATABASE IF NOT EXISTS alaka_dental_clinic
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE alaka_dental_clinic;

CREATE TABLE IF NOT EXISTS clinic_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  clinic_name VARCHAR(150) NOT NULL,
  tagline VARCHAR(150) NOT NULL DEFAULT 'Smarter Clinic. Better Care.',
  doctor_name VARCHAR(120) NOT NULL,
  qualification VARCHAR(150) DEFAULT '',
  reg_number VARCHAR(80) DEFAULT '',
  phone VARCHAR(15) NOT NULL,
  address TEXT,
  invoice_footer_note TEXT,
  appointment_length_mins SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  staff_can_record_payments TINYINT(1) NOT NULL DEFAULT 1,
  staff_can_view_patient_balance TINYINT(1) NOT NULL DEFAULT 1,
  gst_enabled TINYINT(1) NOT NULL DEFAULT 0,
  gst_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  last_backup_at DATETIME NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_single_settings_row CHECK (id = 1)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  designation VARCHAR(100) NOT NULL DEFAULT 'Clinic Staff',
  phone VARCHAR(15) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('OWNER', 'STAFF') NOT NULL DEFAULT 'STAFF',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_active (role, is_active)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  session_id CHAR(64) NOT NULL PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user (user_id),
  INDEX idx_sessions_expires (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS patients (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  patient_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(140) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  age SMALLINT UNSIGNED DEFAULT NULL,
  gender ENUM('Male', 'Female', 'Other') NOT NULL DEFAULT 'Male',
  blood_group VARCHAR(10) DEFAULT '',
  address TEXT,
  medical_conditions JSON NOT NULL,
  drug_allergies JSON NOT NULL,
  notes TEXT,
  dpdp_consent TINYINT(1) NOT NULL DEFAULT 0,
  dpdp_consent_at DATETIME NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_patients_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_patients_phone (phone),
  INDEX idx_patients_name (full_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS appointments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  appointment_code VARCHAR(24) NOT NULL UNIQUE,
  patient_id INT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  slot_time VARCHAR(10) NOT NULL,
  duration_mins SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  reason VARCHAR(255) DEFAULT '',
  status ENUM('Scheduled', 'Arrived', 'Completed', 'Missed', 'Cancelled') NOT NULL DEFAULT 'Scheduled',
  notes TEXT,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  active_slot_key VARCHAR(32) GENERATED ALWAYS AS (
    CASE WHEN status IN ('Scheduled', 'Arrived')
    THEN CONCAT(DATE_FORMAT(appointment_date, '%Y-%m-%d'), '_', slot_time)
    ELSE NULL END
  ) STORED,
  CONSTRAINT fk_appointments_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_appointments_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_active_doctor_slot (active_slot_key),
  INDEX idx_appointments_date_status (appointment_date, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS queue_entries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  queue_date DATE NOT NULL,
  token_number INT UNSIGNED NOT NULL,
  token_label VARCHAR(16) NOT NULL,
  patient_id INT UNSIGNED NOT NULL,
  appointment_id INT UNSIGNED NULL,
  source ENUM('Walk-In', 'Appointment') NOT NULL DEFAULT 'Walk-In',
  status ENUM('Waiting', 'In Consultation', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Waiting',
  notes VARCHAR(255) DEFAULT '',
  checked_in_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  called_at DATETIME NULL,
  completed_at DATETIME NULL,
  created_by INT UNSIGNED NULL,
  CONSTRAINT fk_queue_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_queue_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
  CONSTRAINT fk_queue_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_queue_day_token (queue_date, token_number),
  INDEX idx_queue_date_status (queue_date, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS treatment_catalog (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  catalog_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General',
  default_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS visits (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  visit_code VARCHAR(24) NOT NULL UNIQUE,
  patient_id INT UNSIGNED NOT NULL,
  appointment_id INT UNSIGNED NULL,
  visit_date DATE NOT NULL,
  chief_complaint TEXT NOT NULL,
  tooth_numbers JSON NOT NULL,
  diagnosis TEXT,
  procedures JSON NOT NULL,
  sitting_plan JSON NULL,
  clinical_notes TEXT,
  staff_notes JSON NOT NULL,
  prescriptions JSON NOT NULL,
  follow_up_date DATE NULL,
  doctor_id INT UNSIGNED NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_visits_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  INDEX idx_visits_patient_date (patient_id, visit_date DESC)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS visit_revisions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  visit_id INT UNSIGNED NOT NULL,
  revision_number SMALLINT UNSIGNED NOT NULL,
  reason TEXT NOT NULL,
  previous_snapshot JSON NOT NULL,
  edited_by INT UNSIGNED NOT NULL,
  edited_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_revisions_visit FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE RESTRICT,
  CONSTRAINT fk_revisions_editor FOREIGN KEY (edited_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoices (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  invoice_code VARCHAR(24) NOT NULL UNIQUE,
  patient_id INT UNSIGNED NOT NULL,
  visit_id INT UNSIGNED NULL,
  invoice_date DATE NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  discount_reason VARCHAR(255) DEFAULT '',
  gst_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  gst_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  net_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  notes TEXT,
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_invoices_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_invoices_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoice_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  invoice_id INT UNSIGNED NOT NULL,
  catalog_id INT UNSIGNED NULL,
  description VARCHAR(200) NOT NULL,
  tooth VARCHAR(40) DEFAULT '',
  qty SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  line_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT fk_invoice_items_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  payment_code VARCHAR(24) NOT NULL UNIQUE,
  invoice_id INT UNSIGNED NOT NULL,
  patient_id INT UNSIGNED NOT NULL,
  payment_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_mode ENUM('Cash', 'UPI', 'Card', 'Other') NOT NULL DEFAULT 'Cash',
  reference_no VARCHAR(120) DEFAULT '',
  note VARCHAR(255) DEFAULT '',
  recorded_by INT UNSIGNED NOT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_voided TINYINT(1) NOT NULL DEFAULT 0,
  voided_at DATETIME NULL,
  voided_by INT UNSIGNED NULL,
  void_reason TEXT NULL,
  CONSTRAINT fk_payments_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(20) NOT NULL,
  category VARCHAR(40) NOT NULL,
  description TEXT NOT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_created (created_at DESC)
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW v_invoice_balances AS
SELECT
  i.id AS invoice_id,
  i.invoice_code,
  i.patient_id,
  i.invoice_date,
  i.net_total,
  COALESCE(SUM(CASE WHEN p.is_voided = 0 THEN p.amount ELSE 0 END), 0.00) AS paid_amount,
  GREATEST(i.net_total - COALESCE(SUM(CASE WHEN p.is_voided = 0 THEN p.amount ELSE 0 END), 0.00), 0.00) AS balance_due
FROM invoices i
LEFT JOIN payments p ON p.invoice_id = i.id
GROUP BY i.id, i.invoice_code, i.patient_id, i.invoice_date, i.net_total;
`);

writeFile('database/seed.sql', `
USE alaka_dental_clinic;

INSERT IGNORE INTO clinic_settings (
  id, clinic_name, tagline, doctor_name, qualification, reg_number,
  phone, address, invoice_footer_note, appointment_length_mins,
  staff_can_record_payments, staff_can_view_patient_balance, gst_enabled, gst_rate
) VALUES (
  1,
  'Alaka Multi-Speciality Dental Home',
  'Smarter Clinic. Better Care.',
  'Dr. Rituraj Barman',
  'BDS, Reg. Dental Surgeon (IDA)',
  'ADC/REG/2016/4082',
  '9864011223',
  '1st Floor, Barman Chambers, GS Road, Guwahati, Assam - 781005',
  'Valid payments are acknowledged digitally. Please bring previous prescriptions on follow-up.',
  30, 1, 1, 0, 0.00
);

INSERT IGNORE INTO treatment_catalog (catalog_code, name, category, default_fee) VALUES
  ('TRT-01', 'Dental Consultation & Checkup', 'Diagnostic', 300.00),
  ('TRT-02', 'Digital Dental X-Ray (RVG)', 'Diagnostic', 300.00),
  ('TRT-03', 'Ultrasonic Scaling & Polishing', 'Preventive', 1200.00),
  ('TRT-04', 'Composite Light-Cure Filling', 'Restorative', 1500.00),
  ('TRT-05', 'GIC Tooth Restoration', 'Restorative', 900.00),
  ('TRT-06', 'Root Canal Treatment (RCT) - Anterior/Premolar', 'Endodontics', 3500.00),
  ('TRT-07', 'Root Canal Treatment (RCT) - Molar', 'Endodontics', 4500.00),
  ('TRT-08', 'PFM Dental Crown (Per Unit)', 'Prosthodontics', 3500.00),
  ('TRT-09', 'Zirconia Crown (Per Unit)', 'Prosthodontics', 8000.00),
  ('TRT-10', 'Simple Tooth Extraction', 'Oral Surgery', 800.00),
  ('TRT-11', 'Surgical / Wisdom Tooth Extraction', 'Oral Surgery', 3000.00),
  ('TRT-12', 'Pediatric Pit & Fissure Sealant', 'Pediatric', 800.00);
`);

// ============================================================================
// 3. SERVER (Node.js + Express + bcrypt + Owner & Staff Seed Script)
// ============================================================================

writeFile('server/package.json', JSON.stringify({
  name: 'alaka-dental-clinic-api',
  version: '1.0.0',
  private: true,
  type: 'module',
  scripts: {
    start: 'node src/index.js',
    dev: 'node --watch src/index.js',
    'init-users': 'node scripts/initUsers.js'
  },
  dependencies: {
    bcrypt: '^5.1.1',
    'cookie-parser': '^1.4.6',
    cors: '^2.8.5',
    dotenv: '^16.4.5',
    express: '^4.19.2',
    'express-rate-limit': '^7.4.0',
    helmet: '^7.1.0',
    mysql2: '^3.11.0'
  }
}, null, 2));

writeFile('server/.env.example', `
NODE_ENV=development
PORT=5000
CLIENT_ORIGIN=http://localhost:5173

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=alaka_dental_clinic

SESSION_COOKIE_NAME=alaka_clinic_sid
SESSION_TTL_HOURS=12

INITIAL_OWNER_PASSWORD=owner12345
INITIAL_STAFF_PASSWORD=staff12345
`);

writeFile('server/scripts/initUsers.js', `
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';

dotenv.config();

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'alaka_dental_clinic'
  });

  const ownerHash = await bcrypt.hash(process.env.INITIAL_OWNER_PASSWORD || 'owner12345', 12);
  const staffHash = await bcrypt.hash(process.env.INITIAL_STAFF_PASSWORD || 'staff12345', 12);

  const accounts = [
    ['USR-01', 'Dr. Rituraj Barman', 'Clinic Owner & Chief Dental Surgeon', '9864011223', 'rituraj@barmandental.in', ownerHash, 'OWNER'],
    ['USR-02', 'Hritwik Barman', 'Clinic Operations & Desk', '9864055667', 'hritwik@alakadental.in', staffHash, 'STAFF'],
    ['USR-03', 'Rani Barman', 'Front-Desk Receptionist', '9864088990', 'rani@alakadental.in', staffHash, 'STAFF'],
    ['USR-04', 'Pahi Barman', 'Dental Assistant', '9864077881', 'pahi@alakadental.in', staffHash, 'STAFF'],
    ['USR-05', 'Bikash Barman', 'Dental Chair Assistant', '9864066552', 'bikash@alakadental.in', staffHash, 'STAFF']
  ];

  for (const acc of accounts) {
    await conn.execute(
      'INSERT IGNORE INTO users (user_code, name, designation, phone, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
      acc
    );
  }

  console.log('Owner and 4 staff accounts initialized for Alaka Multi-Speciality Dental Home.');
  await conn.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
`);

console.log('\\nAll folders and starter files created successfully!');
console.log('Next step: Copy DentalClinicApp.jsx into client/src/App.jsx, then run:');
console.log('  cd client && npm install && npm run dev');