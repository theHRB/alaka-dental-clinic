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
      `SELECT s.session_id, s.expires_at,
              u.id, u.user_code, u.name, u.designation, u.phone, u.email, u.role, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.session_id = ? AND s.expires_at > NOW()
       LIMIT 1`,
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
