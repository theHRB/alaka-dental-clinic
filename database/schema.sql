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
