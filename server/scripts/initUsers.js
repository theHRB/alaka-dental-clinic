import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';

dotenv.config();

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'alaka_dental_clinic'
  });

  const ownerHash = await bcrypt.hash(process.env.INITIAL_OWNER_PASSWORD || 'owner12345', 12);
  const staffHash = await bcrypt.hash(process.env.INITIAL_STAFF_PASSWORD || 'staff12345', 12);

  const accounts = [
    ['USR-01', 'Dr. Rituraj Barman', 'Clinic Owner & Chief Dental Surgeon', '9864011223', 'rituraj@barmandental.in', ownerHash, 'OWNER'],
    ['USR-02', 'Hritwik Barman', 'Clinic Operations & Desk', '9864055667', 'hritwik@alakadental.in', staffHash, 'STAFF'],
    ['USR-03', 'Rani Barman', 'Front-Desk Receptionist', '9864088990', 'rani@alakadental.in', staffHash, 'STAFF'],
    ['USR-04', 'Pahi Barman', 'Dental Assistant', '9864077881', 'pahi@alakadental.in', staffHash, 'STAFF'],
    ['USR-05', 'Bikash Barman', 'Dental Chair Assistant', '9864066552', 'bikash@alakadental.in', staffHash, 'STAFF']
  ];

  for (const acc of accounts) {
    await conn.execute(
      'INSERT IGNORE INTO users (user_code, name, designation, phone, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
      acc
    );
  }

  console.log('Owner and 4 staff accounts initialized for Alaka Multi-Speciality Dental Home.');
  await conn.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
