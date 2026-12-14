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
