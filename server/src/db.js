import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { DB_PATH } from './config.js';

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    access_code_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS galleries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    client_name TEXT NOT NULL,
    client_phone TEXT NOT NULL,
    client_phone_normalized TEXT NOT NULL,
    expires_at TEXT,
    view_count INTEGER NOT NULL DEFAULT 0,
    last_accessed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gallery_id INTEGER NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    thumb_filename TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    width INTEGER,
    height INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS download_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gallery_id INTEGER NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
    photo_id INTEGER,
    kind TEXT NOT NULL,
    downloaded_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_photos_gallery ON photos(gallery_id);
  CREATE INDEX IF NOT EXISTS idx_logs_gallery ON download_logs(gallery_id);
`);

// Auto-seed the admin account from environment variables on first run.
// L'accès à l'espace studio se fait avec un code universel unique (pas
// d'email/mot de passe), simple à retenir et à saisir sur mobile.
export function ensureAdminSeeded() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM admins').get().c;
  if (count > 0) return;

  const name = process.env.ADMIN_NAME || 'Admin';
  const code = process.env.ADMIN_ACCESS_CODE || 'ChangeMoi123!';
  const hash = bcrypt.hashSync(code, 10);

  db.prepare(
    'INSERT INTO admins (name, access_code_hash) VALUES (?, ?)'
  ).run(name, hash);

  console.log('[ADN-Studio] Compte admin créé automatiquement avec le code d\'accès défini dans ADMIN_ACCESS_CODE.');
  console.log('[ADN-Studio] Pensez à changer ADMIN_ACCESS_CODE dans votre .env si ce n\'est pas déjà fait.');
}

// Permet de changer le code d'accès universel après coup (garde le même
// compte admin, remplace juste le hash du code).
export function updateAdminAccessCode(adminId, newCode) {
  const hash = bcrypt.hashSync(newCode, 10);
  db.prepare('UPDATE admins SET access_code_hash = ? WHERE id = ?').run(hash, adminId);
}
