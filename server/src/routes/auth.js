import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { OAuth2Client } from 'google-auth-library';
import { pool, normalizePhone, logActivity, getClientIp } from '../db.js';
import { COOKIE_NAME, hashToken, requireAuth } from '../middleware/auth.js';

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' }
});

// POST /api/auth/login — Phone Number or Email + Password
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

// POST /api/auth/google — Whitelist-Only Google Sign-In
router.post('/google', loginLimiter, async (req, res, next) => {
  try {
    const credential = String(req.body.credential || '').trim();
    const ip = getClientIp(req);

    if (!credential) {
      return res.status(400).json({ error: 'Missing Google sign-in token.' });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({ error: 'Google Sign-In is not configured on the server.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();
    const email = String(payload?.email || '').toLowerCase();

    if (!email || !payload?.email_verified) {
      return res.status(401).json({ error: 'Google account email is not verified.' });
    }

    // Strict Clinic Whitelist Check against MySQL users table
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      await logActivity(pool, {
        actor: { name: email, role: 'UNKNOWN' },
        category: 'Auth',
        description: 'Blocked unauthorized Google Sign-In attempt (' + email + ').',
        ip
      });
      return res.status(403).json({
        error: 'This Google account is not authorized for Alaka Multi-Speciality Dental Home. Contact Dr. Rituraj Barman.'
      });
    }

    const user = rows[0];
    if (!user.is_active) {
      await logActivity(pool, {
        actor: { id: user.id, name: user.name, role: user.role },
        category: 'Auth',
        description: 'Blocked Google Sign-In for deactivated account ' + user.name + '.',
        ip
      });
      return res.status(403).json({ error: 'Account is deactivated. Contact Dr. Rituraj Barman.' });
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
      description: 'Signed in via Google (' + email + ').',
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
    console.error('[GOOGLE AUTH ERROR]', err.message);
    return res.status(401).json({ error: 'Google sign-in verification failed. Please try again.' });
  }
});

// GET /api/auth/me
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

// POST /api/auth/logout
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