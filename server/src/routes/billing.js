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
