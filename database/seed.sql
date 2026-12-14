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
