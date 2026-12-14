import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';

dotenv.config();

function cleanSqlForCloud(sql) {
  return sql
    .replace(/CREATE DATABASE[\s\S]*?;/gi, '')
    .replace(/USE\s+\w+\s*;/gi, '');
}

async function run() {
  console.log('Connecting to Aiven MySQL...');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 12486),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'defaultdb',
    ssl: { rejectUnauthorized: false },
    multipleStatements: true
  });

  console.log('Connected! Loading 13 tables from database/schema.sql...');
  const schemaPath = path.resolve(process.cwd(), '../database/schema.sql');
  const seedPath = path.resolve(process.cwd(), '../database/seed.sql');

  const schemaSql = cleanSqlForCloud(fs.readFileSync(schemaPath, 'utf8'));
  const seedSql = cleanSqlForCloud(fs.readFileSync(seedPath, 'utf8'));

  await conn.query(schemaSql);
  console.log('All 13 tables & balance view created!');

  await conn.query(seedSql);
  console.log('Clinic settings & 12 dental treatments seeded!');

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

  console.log('Owner (Dr. Rituraj Barman) & 4 Staff accounts created!');
  await conn.end();
  console.log('\nStep 2 Database Setup 100% Complete!');
}

run().catch((err) => {
  console.error('\nDatabase setup failed:', err.message);
  process.exit(1);
});