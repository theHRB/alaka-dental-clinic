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
