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
