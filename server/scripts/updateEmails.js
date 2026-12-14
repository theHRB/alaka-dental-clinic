import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config();

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 12486),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'defaultdb',
    ssl: { rejectUnauthorized: false }
  });

  // USR-01 = OWNER (Dr. Rituraj Barman), USR-02 = STAFF (Hritwik Barman)
  await conn.execute('UPDATE users SET email = ? WHERE user_code = ?', [
    'hritwikbarman95@gmail.com',
    'USR-01'
  ]);
  await conn.execute('UPDATE users SET email = ? WHERE user_code = ?', [
    'curiousrwtk18@gmail.com',
    'USR-02'
  ]);

  console.log('Real Gmail addresses linked successfully!');
  await conn.end();
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});