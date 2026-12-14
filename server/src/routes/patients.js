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
