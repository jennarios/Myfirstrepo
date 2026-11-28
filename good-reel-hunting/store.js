// Where movie nights are saved.
//
// - If DATABASE_URL is set (a Postgres database, e.g. from Neon or Render),
//   nights are saved there, so they survive restarts on hosting services.
// - Otherwise they're saved to a local file (data/db.json), which is fine on
//   your own computer.
//
// All nights are kept in memory while the app runs; save() writes any night
// that changed since the last save.

const fs = require('fs');
const path = require('path');

async function createStore({ databaseUrl, file }) {
  const db = { nights: {} };

  if (!databaseUrl) {
    try { Object.assign(db, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { /* first run */ }
    let timer = null;
    const write = () => { timer = null; fs.writeFileSync(file, JSON.stringify(db, null, 2)); };
    return {
      db,
      kind: `file (${path.relative(process.cwd(), file) || file})`,
      save() { if (!timer) timer = setTimeout(write, 50); },
      flush() { if (timer) { clearTimeout(timer); write(); } },
    };
  }

  const { Pool } = require('pg');
  const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const pool = new Pool({ connectionString: databaseUrl, ssl: local ? false : { rejectUnauthorized: false }, max: 3 });
  await pool.query(`CREATE TABLE IF NOT EXISTS nights (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const { rows } = await pool.query('SELECT id, data FROM nights');
  const saved = {};
  for (const r of rows) { db.nights[r.id] = r.data; saved[r.id] = JSON.stringify(r.data); }

  // Writes happen one batch at a time so they never overlap.
  let queue = Promise.resolve();
  let scheduled = false;
  const writeChanged = async () => {
    scheduled = false;
    for (const [id, night] of Object.entries(db.nights)) {
      const json = JSON.stringify(night);
      if (saved[id] === json) continue;
      try {
        await pool.query(
          `INSERT INTO nights (id, data, updated_at) VALUES ($1, $2, now())
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
          [id, json],
        );
        saved[id] = json;
      } catch (e) { console.error('Could not save night', id, e.message); }
    }
  };
  return {
    db,
    kind: 'Postgres database',
    save() { if (!scheduled) { scheduled = true; queue = queue.then(writeChanged); } },
    flush() { return queue.then(writeChanged); },
  };
}

module.exports = { createStore };
