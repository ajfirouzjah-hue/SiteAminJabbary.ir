/* شبیه‌ساز D1 روی node:sqlite — فقط برای اجرای محلی و تست‌ها (روی کلادفلر از D1 واقعی استفاده می‌شود) */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

function normArg(v) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof Date) return v.toISOString();
  return v;
}

function makeStmt(db, sql, args) {
  return {
    _sql: sql,
    _args: args,
    bind(...a) {
      return makeStmt(db, sql, a.map(normArg));
    },
    async first(col) {
      const row = db.prepare(sql).get(...args);
      if (!row) return null;
      if (col) return Object.prototype.hasOwnProperty.call(row, col) ? row[col] : null;
      return { ...row };
    },
    async all() {
      const rows = db.prepare(sql).all(...args);
      return { results: rows.map((r) => ({ ...r })), success: true, meta: { changes: 0 } };
    },
    async run() {
      const info = db.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0) } };
    },
    async raw() {
      const rows = db.prepare(sql).all(...args);
      return rows.map((r) => Object.values(r));
    }
  };
}

export function createD1(filePath) {
  if (filePath !== ':memory:') fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  if (filePath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  return {
    _raw: db,
    prepare(sql) {
      return makeStmt(db, sql, []);
    },
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(sql) {
      db.exec(sql);
      return { count: 1 };
    },
    close() {
      db.close();
    }
  };
}

/* اعمال مهاجرت‌های پوشه migrations به ترتیب نام فایل (فقط برای محیط محلی) */
export function applyMigrations(d1, dir) {
  const raw = d1._raw;
  raw.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const applied = [];
  for (const file of files) {
    const done = raw.prepare('SELECT 1 AS ok FROM schema_migrations WHERE name = ?').get(file);
    if (done) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    raw.exec('BEGIN');
    try {
      raw.exec(sql);
      raw.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(file, new Date().toISOString());
      raw.exec('COMMIT');
      applied.push(file);
    } catch (err) {
      raw.exec('ROLLBACK');
      throw new Error('مهاجرت ' + file + ' ناموفق بود: ' + err.message);
    }
  }
  return applied;
}
