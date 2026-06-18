// Startup bootstrap. Runs once before the server starts.
//
// Goals (must be robust whether or not a Docker volume is mounted over the DB):
//  1. Make sure the working database FILE exists and has DATA. If it's missing or
//     empty (e.g. a fresh named volume shadowing the image's DB), copy the
//     image's bundled template database (with all students) into place.
//  2. Make sure every table exists (idempotent CREATE TABLE IF NOT EXISTS) so the
//     app never crashes with "TableDoesNotExist" — no Prisma CLI needed at runtime.
//  3. Seed a default admin ONLY when the AdminUser table is empty. Never overwrite
//     existing credentials.
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const PEPPER = 'ikc-results-2024-pepper';
const dbUrl = process.env.DATABASE_URL || 'file:resultr_v1_dev.db';
const dbFile = dbUrl.startsWith('file:') ? dbUrl.substring(5) : dbUrl;
const workingDbPath = path.isAbsolute(dbFile) ? dbFile : path.join(process.cwd(), dbFile);
const templateDbPath = path.join(__dirname, 'db-template', 'resultr_v1_dev.db');

// Ensure parent directory of workingDbPath exists
const workingDbDir = path.dirname(workingDbPath);
if (!fs.existsSync(workingDbDir)) {
  fs.mkdirSync(workingDbDir, { recursive: true });
}

// ---- 1. Ensure the working DB exists and is populated ----------------------
function tableHasRows(db, table) {
  try {
    const row = db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get();
    return row && row.n > 0;
  } catch {
    return false; // table doesn't exist
  }
}

function workingDbIsUsable() {
  if (!fs.existsSync(workingDbPath)) return false;
  let db;
  try {
    db = new Database(workingDbPath, { readonly: true });
    return tableHasRows(db, 'Student');
  } catch {
    return false;
  } finally {
    if (db) db.close();
  }
}

if (!workingDbIsUsable() && fs.existsSync(templateDbPath)) {
  try {
    fs.copyFileSync(templateDbPath, workingDbPath);
    console.log('Working DB was missing/empty — restored from bundled template.');
  } catch (err) {
    console.error('Failed to copy template DB:', err);
  }
}

// ---- 2 + 3. Ensure schema + seed default admin -----------------------------
const db = new Database(workingDbPath);

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS "Student" (
      "code" TEXT NOT NULL PRIMARY KEY,
      "name" TEXT NOT NULL,
      "dept" TEXT NOT NULL,
      "stage" TEXT NOT NULL,
      "branch" TEXT NOT NULL,
      "email" TEXT,
      "sent" BOOLEAN NOT NULL DEFAULT false,
      "lastSentAt" BIGINT,
      "lastSendError" TEXT,
      "blocked" BOOLEAN NOT NULL DEFAULT false,
      "batch" TEXT,
      "verdict" TEXT,
      "study" TEXT NOT NULL DEFAULT 'صباحي'
   )`,
  `CREATE TABLE IF NOT EXISTS "Subject" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "studentCode" TEXT NOT NULL,
      "sem" INTEGER NOT NULL,
      "name" TEXT NOT NULL,
      "code" TEXT NOT NULL,
      "score" REAL NOT NULL,
      "exam" REAL NOT NULL,
      "total" REAL NOT NULL,
      "result" TEXT NOT NULL,
      "notes" TEXT,
      CONSTRAINT "Subject_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student" ("code") ON DELETE CASCADE ON UPDATE CASCADE
   )`,
  `CREATE TABLE IF NOT EXISTS "Announcement" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "title" TEXT NOT NULL,
      "content" TEXT NOT NULL,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "type" TEXT NOT NULL,
      "createdAt" BIGINT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS "Setting" (
      "key" TEXT NOT NULL PRIMARY KEY,
      "value" TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS "AdminUser" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "username" TEXT NOT NULL,
      "password" TEXT,
      "name" TEXT NOT NULL,
      "role" TEXT NOT NULL DEFAULT 'branch',
      "branch" TEXT,
      "mustChangePassword" BOOLEAN NOT NULL DEFAULT false
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AdminUser_username_key" ON "AdminUser" ("username")`,
];

try {
  for (const stmt of SCHEMA) db.prepare(stmt).run();

  const { n } = db.prepare('SELECT COUNT(*) AS n FROM AdminUser').get();
  if (n === 0) {
    const passHash = crypto.createHash('sha256').update('admin' + PEPPER).digest('hex');
    db.prepare(
      "INSERT INTO AdminUser (id, username, password, name, role, mustChangePassword) VALUES ('1','admin',?,'المدير العام','super',1)"
    ).run(passHash);
    console.log('No admins found — seeded default admin/admin (must change on first login).');
  } else {
    console.log(`AdminUser already populated (${n} user(s)) — leaving credentials untouched.`);
  }

  const students = db.prepare('SELECT COUNT(*) AS n FROM Student').get().n;
  console.log(`Database ready: ${students} student(s).`);
} catch (err) {
  console.error('Seed error:', err);
  process.exit(1);
}
db.close();
