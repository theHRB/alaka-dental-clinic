import fs from 'fs';
import path from 'path';

const root = process.cwd();

function writeFile(relPath, content) {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content.trimStart(), 'utf8');
  console.log('Created:', relPath);
}

// 1. server/src/db.js (With Cloud MySQL SSL fix already enabled)
writeFile('server/src/db.js', `
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'alaka_dental_clinic',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+05:30',
  dateStrings: ['DATE']
});

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function logActivity(connOrPool, { actor, category, description, ip }) {
  const executor = connOrPool || pool;
  await executor.execute(
    'INSERT INTO activity_logs (actor_id, actor_name, actor_role, category, description, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
    [
      actor?.id || null,
      actor?.name || 'System',
      actor?.role || 'SYSTEM',
      category,
      description,
      ip || null
    ]
  );
}

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || null;
}

export function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}
`);

// 2. server/src/index.js (With Render 0.0.0.0 binding fix already enabled)
writeFile('server/src/index.js', `
import dotenv from 'dotenv';
import app from './app.js';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);
app.listen(PORT, '0.0.0.0', () => {
  console.log('Alaka Dental Clinic API running on port ' + PORT);
});
`);

// 3. server/src/middleware/auth.js
writeFile('server/src/middleware/auth.js', `
import crypto from 'crypto';
import { pool } from '../db.js';

export const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'alaka_clinic_sid';

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function requireAuth(req, res, next) {
  try {
    const rawToken = req.cookies?.[COOKIE_NAME];
    if (!rawToken) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const sessionId = hashToken(rawToken);
    const [rows] = await pool.execute(
      \`SELECT s.session_id, s.expires_at,
              u.id, u.user_code, u.name, u.designation, u.phone, u.email, u.role, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.session_id = ? AND s.expires_at > NOW()
       LIMIT 1\`,
      [sessionId]
    );

    if (rows.length === 0) {
      res.clearCookie(COOKIE_NAME);
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      await pool.execute('DELETE FROM sessions WHERE user_id = ?', [user.id]);
      res.clearCookie(COOKIE_NAME);
      return res.status(403).json({ error: 'Account deactivated. Contact Dr. Rituraj Barman.' });
    }

    req.sessionId = sessionId;
    req.user = {
      id: user.id,
      userCode: user.user_code,
      name: user.name,
      designation: user.designation,
      phone: user.phone,
      email: user.email,
      role: user.role
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireOwner(req, res, next) {
  if (!req.user || req.user.role !== 'OWNER') {
    return res.status(403).json({ error: 'Owner access required.' });
  }
  next();
}

export async function loadClinicSettings(req, res, next) {
  try {
    const [rows] = await pool.execute('SELECT * FROM clinic_settings WHERE id = 1 LIMIT 1');
    req.clinicSettings = rows[0] || {};
    next();
  } catch (err) {
    next(err);
  }
}
`);

// 4. server/src/routes/auth.js
writeFile('server/src/routes/auth.js', `
import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { pool, normalizePhone, logActivity, getClientIp } from '../db.js';
import { COOKIE_NAME, hashToken, requireAuth } from '../middleware/auth.js';

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '');
    const ip = getClientIp(req);

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Enter your phone number or email and password.' });
    }

    const isEmail = identifier.includes('@');
    const lookupValue = isEmail ? identifier.toLowerCase() : normalizePhone(identifier);

    const [rows] = await pool.execute(
      isEmail
        ? 'SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1'
        : 'SELECT * FROM users WHERE phone = ? LIMIT 1',
      [lookupValue]
    );

    if (rows.length === 0) {
      await logActivity(pool, {
        actor: { name: identifier, role: 'UNKNOWN' },
        category: 'Auth',
        description: 'Failed login attempt: account not found (' + identifier + ').',
        ip
      });
      return res.status(401).json({ error: 'Invalid phone/email or password.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      await logActivity(pool, {
        actor: { id: user.id, name: user.name, role: user.role },
        category: 'Auth',
        description: 'Blocked login attempt for deactivated account ' + user.name + '.',
        ip
      });
      return res.status(403).json({ error: 'Account is deactivated. Contact Dr. Rituraj Barman.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      await logActivity(pool, {
        actor: { id: user.id, name: user.name, role: user.role },
        category: 'Auth',
        description: 'Failed login attempt (wrong password) for ' + user.name + '.',
        ip
      });
      return res.status(401).json({ error: 'Invalid phone/email or password.' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const sessionId = hashToken(rawToken);
    const ttlHours = Number(process.env.SESSION_TTL_HOURS || 12);

    await pool.execute(
      'INSERT INTO sessions (session_id, user_id, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))',
      [sessionId, user.id, ip, String(req.headers['user-agent'] || '').slice(0, 250), ttlHours]
    );

    await logActivity(pool, {
      actor: { id: user.id, name: user.name, role: user.role },
      category: 'Auth',
      description: 'Signed in via ' + (isEmail ? 'email' : 'mobile number') + '.',
      ip
    });

    res.cookie(COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: ttlHours * 60 * 60 * 1000
    });

    res.json({
      user: {
        id: user.id,
        userCode: user.user_code,
        name: user.name,
        designation: user.designation,
        phone: user.phone,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [settingsRows] = await pool.execute(
      'SELECT clinic_name, tagline, doctor_name, qualification, reg_number, phone, address, invoice_footer_note, appointment_length_mins, staff_can_record_payments, staff_can_view_patient_balance, gst_enabled, gst_rate FROM clinic_settings WHERE id = 1 LIMIT 1'
    );
    res.json({ user: req.user, clinic: settingsRows[0] || null });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await pool.execute('DELETE FROM sessions WHERE session_id = ?', [req.sessionId]);
    await logActivity(pool, {
      actor: req.user,
      category: 'Auth',
      description: 'Signed out.',
      ip: getClientIp(req)
    });
    res.clearCookie(COOKIE_NAME);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
`);

// 5. server/src/routes/patients.js
writeFile('server/src/routes/patients.js', `
import express from 'express';
import { pool, withTransaction, normalizePhone, logActivity, getClientIp } from '../db.js';
import { requireAuth, loadClinicSettings } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, loadClinicSettings);

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      const [rows] = await pool.execute('SELECT * FROM patients ORDER BY id DESC LIMIT 100');
      return res.json({ patients: rows });
    }
    const phoneDigits = normalizePhone(q);
    const likeTerm = '%' + q + '%';
    const [rows] = await pool.execute(
      'SELECT * FROM patients WHERE patient_code LIKE ? OR full_name LIKE ? OR phone LIKE ? ORDER BY id DESC LIMIT 50',
      [likeTerm, likeTerm, '%' + (phoneDigits || q) + '%']
    );
    res.json({ patients: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/check-phone/:phone', async (req, res, next) => {
  try {
    const cleanPhone = normalizePhone(req.params.phone);
    if (cleanPhone.length !== 10) return res.json({ matches: [] });
    const [rows] = await pool.execute(
      'SELECT id, patient_code, full_name, age, gender, phone FROM patients WHERE phone = ? ORDER BY id ASC',
      [cleanPhone]
    );
    res.json({ matches: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [ptRows] = await pool.execute('SELECT * FROM patients WHERE id = ? LIMIT 1', [req.params.id]);
    if (ptRows.length === 0) return res.status(404).json({ error: 'Patient not found.' });
    const patient = ptRows[0];

    const [family] = await pool.execute(
      'SELECT id, patient_code, full_name, age, gender FROM patients WHERE phone = ? AND id <> ?',
      [patient.phone, patient.id]
    );
    const [visits] = await pool.execute(
      'SELECT * FROM visits WHERE patient_id = ? ORDER BY visit_date DESC, id DESC',
      [patient.id]
    );

    const canViewBalance = req.user.role === 'OWNER' || Boolean(req.clinicSettings.staff_can_view_patient_balance);
    let balanceSummary = null;
    if (canViewBalance) {
      const [balRows] = await pool.execute(
        'SELECT COALESCE(SUM(balance_due), 0) AS total_unpaid FROM v_invoice_balances WHERE patient_id = ?',
        [patient.id]
      );
      balanceSummary = { totalUnpaid: Number(balRows[0]?.total_unpaid || 0) };
    }

    res.json({ patient, family, visits, balanceSummary });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const phone = normalizePhone(req.body.phone);
    const age = req.body.age ? Number(req.body.age) : null;
    const gender = ['Male', 'Female', 'Other'].includes(req.body.gender) ? req.body.gender : 'Male';
    const bloodGroup = String(req.body.bloodGroup || '').trim();
    const address = String(req.body.address || '').trim();
    const medicalConditions = Array.isArray(req.body.medicalConditions) ? req.body.medicalConditions : [];
    const drugAllergies = Array.isArray(req.body.drugAllergies) ? req.body.drugAllergies : [];
    const notes = String(req.body.notes || '').trim();
    const dpdpConsent = req.body.dpdpConsent ? 1 : 0;

    if (!fullName || phone.length !== 10) {
      return res.status(400).json({ error: 'Full name and a valid 10-digit mobile number are required.' });
    }

    const [dup] = await pool.execute(
      'SELECT patient_code, full_name FROM patients WHERE phone = ? AND LOWER(full_name) = LOWER(?) LIMIT 1',
      [phone, fullName]
    );
    if (dup.length > 0) {
      return res.status(409).json({
        error: 'Duplicate patient blocked: ' + dup[0].full_name + ' (' + dup[0].patient_code + ') already exists.'
      });
    }

    const created = await withTransaction(async (conn) => {
      const [insertRes] = await conn.execute(
        'INSERT INTO patients (patient_code, full_name, phone, age, gender, blood_group, address, medical_conditions, drug_allergies, notes, dpdp_consent, dpdp_consent_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'TEMP', fullName, phone, age, gender, bloodGroup, address,
          JSON.stringify(medicalConditions), JSON.stringify(drugAllergies),
          notes, dpdpConsent, dpdpConsent ? new Date() : null, req.user.id
        ]
      );
      const newId = insertRes.insertId;
      const patientCode = 'PAT' + String(newId).padStart(4, '0');
      await conn.execute('UPDATE patients SET patient_code = ? WHERE id = ?', [patientCode, newId]);

      await logActivity(conn, {
        actor: req.user,
        category: 'Patient',
        description: 'Registered patient ' + fullName + ' (' + patientCode + ').',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute('SELECT * FROM patients WHERE id = ?', [newId]);
      return rows[0];
    });

    res.status(201).json({ patient: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const phone = normalizePhone(req.body.phone);
    if (!fullName || phone.length !== 10) {
      return res.status(400).json({ error: 'Full name and a valid 10-digit mobile number are required.' });
    }

    await pool.execute(
      'UPDATE patients SET full_name = ?, phone = ?, age = ?, gender = ?, blood_group = ?, address = ?, medical_conditions = ?, drug_allergies = ?, notes = ? WHERE id = ?',
      [
        fullName, phone, req.body.age ? Number(req.body.age) : null,
        req.body.gender || 'Male', String(req.body.bloodGroup || '').trim(),
        String(req.body.address || '').trim(),
        JSON.stringify(Array.isArray(req.body.medicalConditions) ? req.body.medicalConditions : []),
        JSON.stringify(Array.isArray(req.body.drugAllergies) ? req.body.drugAllergies : []),
        String(req.body.notes || '').trim(), req.params.id
      ]
    );

    await logActivity(pool, {
      actor: req.user,
      category: 'Patient',
      description: 'Updated profile for patient #' + req.params.id + ' (' + fullName + ').',
      ip: getClientIp(req)
    });

    const [rows] = await pool.execute('SELECT * FROM patients WHERE id = ?', [req.params.id]);
    res.json({ patient: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
`);

// 6. server/src/routes/schedule.js
writeFile('server/src/routes/schedule.js', `
import express from 'express';
import { pool, withTransaction, logActivity, getClientIp, getTodayIST } from '../db.js';
import { requireAuth, loadClinicSettings } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, loadClinicSettings);

router.get('/appointments', async (req, res, next) => {
  try {
    const date = String(req.query.date || getTodayIST());
    const [rows] = await pool.execute(
      'SELECT a.*, p.patient_code, p.full_name, p.phone, p.medical_conditions, p.drug_allergies FROM appointments a JOIN patients p ON p.id = a.patient_id WHERE a.appointment_date = ? ORDER BY a.slot_time ASC',
      [date]
    );
    res.json({ date, appointments: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/appointments', async (req, res, next) => {
  try {
    const { patientId, appointmentDate, slotTime, reason, notes } = req.body;
    const duration = Number(req.clinicSettings.appointment_length_mins || 30);

    if (!patientId || !appointmentDate || !slotTime) {
      return res.status(400).json({ error: 'Patient, appointment date, and time slot are required.' });
    }

    const created = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        'INSERT INTO appointments (appointment_code, patient_id, appointment_date, slot_time, duration_mins, reason, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ['TEMP', patientId, appointmentDate, slotTime, duration, reason || '', notes || '', req.user.id]
      );
      const code = 'APT-' + (500 + ins.insertId);
      await conn.execute('UPDATE appointments SET appointment_code = ? WHERE id = ?', [code, ins.insertId]);

      await logActivity(conn, {
        actor: req.user,
        category: 'Appointment',
        description: 'Booked ' + code + ' on ' + appointmentDate + ' at ' + slotTime + '.',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute('SELECT * FROM appointments WHERE id = ?', [ins.insertId]);
      return rows[0];
    });

    res.status(201).json({ appointment: created });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Double-booking blocked: this slot is already booked.' });
    }
    next(err);
  }
});

router.patch('/appointments/:id/status', async (req, res, next) => {
  try {
    const nextStatus = req.body.status;
    if (!['Scheduled', 'Arrived', 'Completed', 'Missed', 'Cancelled'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid appointment status.' });
    }

    const result = await withTransaction(async (conn) => {
      const [aptRows] = await conn.execute('SELECT * FROM appointments WHERE id = ? FOR UPDATE', [req.params.id]);
      if (aptRows.length === 0) throw Object.assign(new Error('Appointment not found.'), { status: 404 });
      const apt = aptRows[0];

      await conn.execute('UPDATE appointments SET status = ? WHERE id = ?', [nextStatus, apt.id]);

      let queueToken = null;
      if (nextStatus === 'Arrived') {
        const today = getTodayIST();
        const [maxRows] = await conn.execute(
          'SELECT COALESCE(MAX(token_number), 0) AS max_tok FROM queue_entries WHERE queue_date = ? FOR UPDATE',
          [today]
        );
        const nextNum = Number(maxRows[0].max_tok) + 1;
        const tokenLabel = 'T-' + String(nextNum).padStart(2, '0');

        const [qIns] = await conn.execute(
          'INSERT INTO queue_entries (queue_date, token_number, token_label, patient_id, appointment_id, source, status, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [today, nextNum, tokenLabel, apt.patient_id, apt.id, 'Appointment', 'Waiting', apt.reason || '', req.user.id]
        );
        queueToken = { id: qIns.insertId, tokenLabel };
      }

      await logActivity(conn, {
        actor: req.user,
        category: 'Appointment',
        description: 'Marked ' + apt.appointment_code + ' as ' + nextStatus + '.',
        ip: getClientIp(req)
      });

      return { status: nextStatus, queueToken };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/queue', async (req, res, next) => {
  try {
    const date = String(req.query.date || getTodayIST());
    const [rows] = await pool.execute(
      'SELECT q.*, p.patient_code, p.full_name, p.phone, p.medical_conditions, p.drug_allergies FROM queue_entries q JOIN patients p ON p.id = q.patient_id WHERE q.queue_date = ? ORDER BY q.token_number ASC',
      [date]
    );
    res.json({ date, queue: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/queue/walk-in', async (req, res, next) => {
  try {
    const { patientId, notes } = req.body;
    if (!patientId) return res.status(400).json({ error: 'Patient ID is required.' });
    const today = getTodayIST();

    const entry = await withTransaction(async (conn) => {
      const [active] = await conn.execute(
        "SELECT token_label FROM queue_entries WHERE queue_date = ? AND patient_id = ? AND status IN ('Waiting', 'In Consultation') LIMIT 1",
        [today, patientId]
      );
      if (active.length > 0) {
        throw Object.assign(new Error('Patient already has an active token today (' + active[0].token_label + ').'), { status: 409 });
      }

      const [maxRows] = await conn.execute(
        'SELECT COALESCE(MAX(token_number), 0) AS max_tok FROM queue_entries WHERE queue_date = ? FOR UPDATE',
        [today]
      );
      const nextNum = Number(maxRows[0].max_tok) + 1;
      const tokenLabel = 'T-' + String(nextNum).padStart(2, '0');

      const [ins] = await conn.execute(
        'INSERT INTO queue_entries (queue_date, token_number, token_label, patient_id, source, status, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [today, nextNum, tokenLabel, patientId, 'Walk-In', 'Waiting', notes || '', req.user.id]
      );

      await logActivity(conn, {
        actor: req.user,
        category: 'Queue',
        description: 'Checked in walk-in patient #' + patientId + ' as ' + tokenLabel + '.',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute('SELECT * FROM queue_entries WHERE id = ?', [ins.insertId]);
      return rows[0];
    });

    res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
});

router.patch('/queue/:id/status', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['Waiting', 'In Consultation', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid queue status.' });
    }

    await pool.execute(
      "UPDATE queue_entries SET status = ?, called_at = CASE WHEN ? = 'In Consultation' THEN NOW() ELSE called_at END, completed_at = CASE WHEN ? = 'Completed' THEN NOW() ELSE completed_at END WHERE id = ?",
      [status, status, status, req.params.id]
    );

    await logActivity(pool, {
      actor: req.user,
      category: 'Queue',
      description: 'Updated queue entry #' + req.params.id + ' to ' + status + '.',
      ip: getClientIp(req)
    });

    res.json({ ok: true, status });
  } catch (err) {
    next(err);
  }
});

export default router;
`);

// 7. server/src/routes/visits.js
writeFile('server/src/routes/visits.js', `
import express from 'express';
import { pool, withTransaction, logActivity, getClientIp, getTodayIST } from '../db.js';
import { requireAuth, requireOwner } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const patientId = req.query.patientId;
    const sql = patientId
      ? 'SELECT v.*, p.patient_code, p.full_name, p.phone, p.drug_allergies, p.medical_conditions FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.patient_id = ? ORDER BY v.visit_date DESC, v.id DESC'
      : 'SELECT v.*, p.patient_code, p.full_name, p.phone, p.drug_allergies, p.medical_conditions FROM visits v JOIN patients p ON p.id = v.patient_id ORDER BY v.visit_date DESC, v.id DESC LIMIT 100';
    const [visits] = await pool.execute(sql, patientId ? [patientId] : []);
    res.json({ visits });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      patientId, appointmentId, visitDate, chiefComplaint,
      toothNumbers, diagnosis, procedures, sittingPlan,
      clinicalNotes, prescriptions, followUpDate
    } = req.body;

    if (!patientId || !String(chiefComplaint || '').trim()) {
      return res.status(400).json({ error: 'Patient and chief complaint are required.' });
    }

    const created = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        'INSERT INTO visits (visit_code, patient_id, appointment_id, visit_date, chief_complaint, tooth_numbers, diagnosis, procedures, sitting_plan, clinical_notes, staff_notes, prescriptions, follow_up_date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'TEMP', patientId, appointmentId || null, visitDate || getTodayIST(),
          String(chiefComplaint).trim(),
          JSON.stringify(Array.isArray(toothNumbers) ? toothNumbers : []),
          diagnosis || '',
          JSON.stringify(Array.isArray(procedures) ? procedures : []),
          sittingPlan ? JSON.stringify(sittingPlan) : null,
          clinicalNotes || '', '[]',
          JSON.stringify(Array.isArray(prescriptions) ? prescriptions : []),
          followUpDate || null, req.user.id
        ]
      );
      const visitCode = 'VIS-' + (1000 + ins.insertId);
      await conn.execute('UPDATE visits SET visit_code = ? WHERE id = ?', [visitCode, ins.insertId]);

      await logActivity(conn, {
        actor: req.user,
        category: 'Visit',
        description: 'Recorded clinical visit ' + visitCode + ' for patient #' + patientId + '.',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute('SELECT * FROM visits WHERE id = ?', [ins.insertId]);
      return rows[0];
    });

    res.status(201).json({ visit: created });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/staff-note', async (req, res, next) => {
  try {
    const noteText = String(req.body.text || '').trim();
    if (!noteText) return res.status(400).json({ error: 'Note text is required.' });

    const [rows] = await pool.execute('SELECT visit_code, staff_notes FROM visits WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Visit not found.' });

    const existing = Array.isArray(rows[0].staff_notes)
      ? rows[0].staff_notes
      : JSON.parse(rows[0].staff_notes || '[]');

    existing.push({
      text: noteText,
      addedBy: req.user.name,
      role: req.user.role,
      addedAt: new Date().toISOString()
    });

    await pool.execute('UPDATE visits SET staff_notes = ? WHERE id = ?', [JSON.stringify(existing), req.params.id]);
    await logActivity(pool, {
      actor: req.user,
      category: 'Visit',
      description: 'Appended staff note to ' + rows[0].visit_code + '.',
      ip: getClientIp(req)
    });

    res.json({ ok: true, staffNotes: existing });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireOwner, async (req, res, next) => {
  try {
    const revisionReason = String(req.body.revisionReason || '').trim();
    if (revisionReason.length < 4) {
      return res.status(400).json({ error: 'A mandatory revision reason is required.' });
    }

    const updated = await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM visits WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) throw Object.assign(new Error('Visit not found.'), { status: 404 });
      const prev = rows[0];

      const [revCountRows] = await conn.execute(
        'SELECT COALESCE(MAX(revision_number), 0) AS max_rev FROM visit_revisions WHERE visit_id = ?',
        [prev.id]
      );
      const nextRev = Number(revCountRows[0].max_rev) + 1;

      await conn.execute(
        'INSERT INTO visit_revisions (visit_id, revision_number, reason, previous_snapshot, edited_by) VALUES (?, ?, ?, ?, ?)',
        [prev.id, nextRev, revisionReason, JSON.stringify(prev), req.user.id]
      );

      await conn.execute(
        'UPDATE visits SET chief_complaint = ?, tooth_numbers = ?, diagnosis = ?, procedures = ?, sitting_plan = ?, clinical_notes = ?, prescriptions = ?, follow_up_date = ? WHERE id = ?',
        [
          req.body.chiefComplaint ?? prev.chief_complaint,
          JSON.stringify(req.body.toothNumbers ?? prev.tooth_numbers),
          req.body.diagnosis ?? prev.diagnosis,
          JSON.stringify(req.body.procedures ?? prev.procedures),
          req.body.sittingPlan !== undefined ? JSON.stringify(req.body.sittingPlan) : prev.sitting_plan,
          req.body.clinicalNotes ?? prev.clinical_notes,
          JSON.stringify(req.body.prescriptions ?? prev.prescriptions),
          req.body.followUpDate ?? prev.follow_up_date,
          prev.id
        ]
      );

      await logActivity(conn, {
        actor: req.user,
        category: 'Visit Revision',
        description: 'Edited ' + prev.visit_code + ' (Rev #' + nextRev + '). Reason: ' + revisionReason,
        ip: getClientIp(req)
      });

      const [afterRows] = await conn.execute('SELECT * FROM visits WHERE id = ?', [prev.id]);
      return afterRows[0];
    });

    res.json({ visit: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
`);

// 8. server/src/routes/billing.js
writeFile('server/src/routes/billing.js', `
import express from 'express';
import { pool, withTransaction, logActivity, getClientIp, getTodayIST } from '../db.js';
import { requireAuth, requireOwner, loadClinicSettings } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, loadClinicSettings);

router.get('/invoices', async (req, res, next) => {
  try {
    const patientId = req.query.patientId;
    const [invoices] = await pool.execute(
      patientId
        ? 'SELECT i.*, b.paid_amount, b.balance_due, p.patient_code, p.full_name, p.phone FROM invoices i JOIN v_invoice_balances b ON b.invoice_id = i.id JOIN patients p ON p.id = i.patient_id WHERE i.patient_id = ? ORDER BY i.id DESC'
        : 'SELECT i.*, b.paid_amount, b.balance_due, p.patient_code, p.full_name, p.phone FROM invoices i JOIN v_invoice_balances b ON b.invoice_id = i.id JOIN patients p ON p.id = i.patient_id ORDER BY i.id DESC LIMIT 100',
      patientId ? [patientId] : []
    );

    if (invoices.length === 0) return res.json({ invoices: [] });

    const ids = invoices.map((i) => i.id);
    const placeholders = ids.map(() => '?').join(',');
    const [items] = await pool.execute('SELECT * FROM invoice_items WHERE invoice_id IN (' + placeholders + ')', ids);
    const [payments] = await pool.execute(
      'SELECT py.*, u.name AS recorded_by_name, vu.name AS voided_by_name FROM payments py JOIN users u ON u.id = py.recorded_by LEFT JOIN users vu ON vu.id = py.voided_by WHERE py.invoice_id IN (' + placeholders + ') ORDER BY py.id DESC',
      ids
    );

    const canSeeBalance = req.user.role === 'OWNER' || Boolean(req.clinicSettings.staff_can_view_patient_balance);
    const enriched = invoices.map((inv) => ({
      ...inv,
      balance_due: canSeeBalance ? inv.balance_due : null,
      items: items.filter((it) => it.invoice_id === inv.id),
      payments: payments.filter((py) => py.invoice_id === inv.id)
    }));

    res.json({ invoices: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/invoices', async (req, res, next) => {
  try {
    const { patientId, visitId, items, discount = 0, discountReason = '', notes = '' } = req.body;
    if (!patientId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Patient and at least one billing item are required.' });
    }

    const subtotal = items.reduce(
      (sum, it) => sum + Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.unitPrice || 0)),
      0
    );
    const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount || 0)));
    const taxable = subtotal - safeDiscount;
    const gstRate = req.clinicSettings.gst_enabled ? Number(req.clinicSettings.gst_rate || 0) : 0;
    const gstAmount = Number(((taxable * gstRate) / 100).toFixed(2));
    const netTotal = Number((taxable + gstAmount).toFixed(2));

    const invoice = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        'INSERT INTO invoices (invoice_code, patient_id, visit_id, invoice_date, subtotal, discount, discount_reason, gst_rate, gst_amount, net_total, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ['TEMP', patientId, visitId || null, getTodayIST(), subtotal, safeDiscount, discountReason, gstRate, gstAmount, netTotal, notes, req.user.id]
      );
      const code = 'INV-' + (2000 + ins.insertId);
      await conn.execute('UPDATE invoices SET invoice_code = ? WHERE id = ?', [code, ins.insertId]);

      for (const it of items) {
        const qty = Math.max(1, Number(it.qty || 1));
        const unitPrice = Math.max(0, Number(it.unitPrice || 0));
        await conn.execute(
          'INSERT INTO invoice_items (invoice_id, catalog_id, description, tooth, qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [ins.insertId, it.catalogId || null, String(it.description || '').trim(), it.tooth || '', qty, unitPrice, qty * unitPrice]
        );
      }

      await logActivity(conn, {
        actor: req.user,
        category: 'Billing',
        description: 'Generated invoice ' + code + ' (Net Rs ' + netTotal + ').',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute('SELECT * FROM invoices WHERE id = ?', [ins.insertId]);
      return rows[0];
    });

    res.status(201).json({ invoice });
  } catch (err) {
    next(err);
  }
});

router.post('/payments', async (req, res, next) => {
  try {
    if (req.user.role === 'STAFF' && !req.clinicSettings.staff_can_record_payments) {
      return res.status(403).json({ error: 'Recording payments is disabled for Staff in Clinic Settings.' });
    }

    const { invoiceId, amount, mode = 'Cash', referenceNo = '', note = '' } = req.body;
    const payAmt = Number(amount);
    if (!invoiceId || !(payAmt > 0)) {
      return res.status(400).json({ error: 'Valid invoice and positive amount are required.' });
    }

    const payment = await withTransaction(async (conn) => {
      const [balRows] = await conn.execute('SELECT * FROM v_invoice_balances WHERE invoice_id = ?', [invoiceId]);
      if (balRows.length === 0) throw Object.assign(new Error('Invoice not found.'), { status: 404 });
      const bal = balRows[0];

      if (payAmt > Number(bal.balance_due) + 0.01) {
        throw Object.assign(new Error('Amount exceeds remaining balance due.'), { status: 400 });
      }

      const [ins] = await conn.execute(
        'INSERT INTO payments (payment_code, invoice_id, patient_id, payment_date, amount, payment_mode, reference_no, note, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ['TEMP', invoiceId, bal.patient_id, getTodayIST(), payAmt, mode, referenceNo, note, req.user.id]
      );
      const code = 'PAY-' + (3000 + ins.insertId);
      await conn.execute('UPDATE payments SET payment_code = ? WHERE id = ?', [code, ins.insertId]);

      await logActivity(conn, {
        actor: req.user,
        category: 'Payment',
        description: 'Recorded ' + code + ' of Rs ' + payAmt + ' (' + mode + ') against ' + bal.invoice_code + '.',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute('SELECT * FROM payments WHERE id = ?', [ins.insertId]);
      return rows[0];
    });

    res.status(201).json({ payment });
  } catch (err) {
    next(err);
  }
});

router.post('/payments/:id/void', requireOwner, async (req, res, next) => {
  try {
    const voidReason = String(req.body.reason || '').trim();
    if (voidReason.length < 5) {
      return res.status(400).json({ error: 'A written reason (min 5 characters) is mandatory.' });
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM payments WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) throw Object.assign(new Error('Payment not found.'), { status: 404 });
      if (rows[0].is_voided) throw Object.assign(new Error('Payment is already voided.'), { status: 400 });

      await conn.execute(
        'UPDATE payments SET is_voided = 1, voided_at = NOW(), voided_by = ?, void_reason = ? WHERE id = ?',
        [req.user.id, voidReason, req.params.id]
      );

      await logActivity(conn, {
        actor: req.user,
        category: 'Payment Void',
        description: 'VOIDED ' + rows[0].payment_code + '. Reason: ' + voidReason,
        ip: getClientIp(req)
      });
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
`);

// 9. server/src/routes/ownerAdmin.js
writeFile('server/src/routes/ownerAdmin.js', `
import express from 'express';
import bcrypt from 'bcrypt';
import { pool, withTransaction, normalizePhone, logActivity, getClientIp, getTodayIST } from '../db.js';
import { requireAuth, requireOwner } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireOwner);

router.get('/revenue', async (req, res, next) => {
  try {
    const end = String(req.query.end || getTodayIST());
    const start = String(req.query.start || end);

    const [daily] = await pool.execute(
      'SELECT payment_date, SUM(amount) AS revenue, COUNT(*) AS payment_count FROM payments WHERE is_voided = 0 AND payment_date BETWEEN ? AND ? GROUP BY payment_date ORDER BY payment_date ASC',
      [start, end]
    );
    const [byMode] = await pool.execute(
      'SELECT payment_mode AS mode, SUM(amount) AS total FROM payments WHERE is_voided = 0 AND payment_date BETWEEN ? AND ? GROUP BY payment_mode',
      [start, end]
    );
    const [pendingDues] = await pool.execute(
      'SELECT b.*, p.patient_code, p.full_name, p.phone FROM v_invoice_balances b JOIN patients p ON p.id = b.patient_id WHERE b.balance_due > 0 ORDER BY b.balance_due DESC'
    );

    const totalCollected = daily.reduce((s, r) => s + Number(r.revenue || 0), 0);
    const totalPending = pendingDues.reduce((s, r) => s + Number(r.balance_due || 0), 0);
    res.json({ start, end, totalCollected, totalPending, daily, byMode, pendingDues });
  } catch (err) {
    next(err);
  }
});

router.get('/employees', async (_req, res, next) => {
  try {
    const [users] = await pool.execute(
      'SELECT id, user_code, name, designation, phone, email, role, is_active, created_at FROM users ORDER BY id ASC'
    );
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.post('/employees', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const designation = String(req.body.designation || 'Clinic Staff').trim();
    const phone = normalizePhone(req.body.phone);
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name || phone.length !== 10 || !email.includes('@') || password.length < 6) {
      return res.status(400).json({ error: 'Name, 10-digit phone, email, and 6+ char password are required.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        "INSERT INTO users (user_code, name, designation, phone, email, password_hash, role, is_active) VALUES ('TEMP', ?, ?, ?, ?, ?, 'STAFF', 1)",
        [name, designation, phone, email, passwordHash]
      );
      const userCode = 'USR-' + String(ins.insertId).padStart(2, '0');
      await conn.execute('UPDATE users SET user_code = ? WHERE id = ?', [userCode, ins.insertId]);

      await logActivity(conn, {
        actor: req.user,
        category: 'Employee',
        description: 'Created staff account ' + name + ' (' + userCode + ').',
        ip: getClientIp(req)
      });

      const [rows] = await conn.execute(
        'SELECT id, user_code, name, designation, phone, email, role, is_active FROM users WHERE id = ?',
        [ins.insertId]
      );
      return rows[0];
    });

    res.status(201).json({ user: created });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'That phone number or email is already registered.' });
    }
    next(err);
  }
});

router.patch('/employees/:id/status', async (req, res, next) => {
  try {
    const isActive = req.body.isActive ? 1 : 0;
    const [rows] = await pool.execute('SELECT id, user_code, name, role FROM users WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found.' });
    if (rows[0].role === 'OWNER') return res.status(400).json({ error: 'Owner account cannot be deactivated.' });

    await withTransaction(async (conn) => {
      await conn.execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive, req.params.id]);
      if (!isActive) await conn.execute('DELETE FROM sessions WHERE user_id = ?', [req.params.id]);
      await logActivity(conn, {
        actor: req.user,
        category: 'Employee',
        description: (isActive ? 'Reactivated ' : 'Deactivated ') + rows[0].name + '.',
        ip: getClientIp(req)
      });
    });

    res.json({ ok: true, isActive: Boolean(isActive) });
  } catch (err) {
    next(err);
  }
});

router.post('/employees/:id/reset-password', async (req, res, next) => {
  try {
    const newPassword = String(req.body.newPassword || '');
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);

    await withTransaction(async (conn) => {
      await conn.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, req.params.id]);
      await conn.execute('DELETE FROM sessions WHERE user_id = ?', [req.params.id]);
      await logActivity(conn, {
        actor: req.user,
        category: 'Employee',
        description: 'Reset password for user #' + req.params.id + '.',
        ip: getClientIp(req)
      });
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/logs', async (req, res, next) => {
  try {
    const category = String(req.query.category || 'ALL');
    const [logs] = await pool.execute(
      category !== 'ALL'
        ? 'SELECT * FROM activity_logs WHERE category = ? ORDER BY id DESC LIMIT 200'
        : 'SELECT * FROM activity_logs ORDER BY id DESC LIMIT 200',
      category !== 'ALL' ? [category] : []
    );
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const s = req.body;
    await pool.execute(
      'UPDATE clinic_settings SET clinic_name = ?, tagline = ?, doctor_name = ?, qualification = ?, reg_number = ?, phone = ?, address = ?, invoice_footer_note = ?, appointment_length_mins = ?, staff_can_record_payments = ?, staff_can_view_patient_balance = ?, gst_enabled = ?, gst_rate = ? WHERE id = 1',
      [
        String(s.clinicName || '').trim(),
        String(s.tagline || 'Smarter Clinic. Better Care.').trim(),
        String(s.doctorName || '').trim(),
        String(s.qualification || '').trim(),
        String(s.regNumber || '').trim(),
        normalizePhone(s.phone),
        String(s.address || '').trim(),
        String(s.invoiceFooterNote || '').trim(),
        Number(s.appointmentLengthMins || 30),
        s.staffCanRecordPayments ? 1 : 0,
        s.staffCanViewPatientBalance ? 1 : 0,
        s.gstEnabled ? 1 : 0,
        s.gstEnabled ? Number(s.gstRate || 0) : 0
      ]
    );

    await logActivity(pool, {
      actor: req.user,
      category: 'Settings',
      description: 'Updated clinic letterhead & staff permissions.',
      ip: getClientIp(req)
    });

    const [rows] = await pool.execute('SELECT * FROM clinic_settings WHERE id = 1');
    res.json({ settings: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
`);

// 10. server/src/app.js
writeFile('server/src/app.js', `
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import patientRoutes from './routes/patients.js';
import scheduleRoutes from './routes/schedule.js';
import visitRoutes from './routes/visits.js';
import billingRoutes from './routes/billing.js';
import ownerAdminRoutes from './routes/ownerAdmin.js';
import { requireAuth } from './middleware/auth.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  try {
    await pool.execute('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'db_error', message: err.message });
  }
});

app.get('/api/catalog', requireAuth, async (_req, res, next) => {
  try {
    const [items] = await pool.execute(
      'SELECT id, catalog_code, name, category, default_fee FROM treatment_catalog WHERE is_active = 1 ORDER BY id ASC'
    );
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api', scheduleRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/owner', ownerAdminRoutes);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('[API ERROR]', err);
  res.status(status).json({
    error: status >= 500 ? 'Internal server error. Please try again.' : err.message
  });
});

export default app;
`);

console.log('\nStep 1 Complete! All 10 cloud-ready files created inside server/src/.');


