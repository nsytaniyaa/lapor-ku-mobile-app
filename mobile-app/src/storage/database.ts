import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

export const getDB = async (): Promise<SQLite.SQLiteDatabase> => {
  if (!db) {
    db = await SQLite.openDatabaseAsync('lapor_ku.db');
    await initTables(db);
  }
  return db;
};

const initTables = async (database: SQLite.SQLiteDatabase): Promise<void> => {
  // Tabel cache laporan dari server
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS reports_cache (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      photo_uri TEXT,
      latitude REAL,
      longitude REAL,
      status TEXT DEFAULT 'pending',
      user_id INTEGER,
      user_name TEXT,
      created_at TEXT,
      synced INTEGER DEFAULT 1
    );
  `);

  // Tabel antrian laporan yang dibuat saat offline
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS pending_reports (
      local_id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      photo_uri TEXT,
      latitude REAL,
      longitude REAL,
      created_at TEXT DEFAULT (datetime('now')),
      retry_count INTEGER DEFAULT 0
    );
  `);

  console.log('✅ SQLite tables ready');
};

// ── CACHE OPERATIONS ──────────────────────────────────

export const cacheReports = async (reports: any[]): Promise<void> => {
  const database = await getDB();
  // Hapus cache lama, ganti dengan data terbaru dari server
  await database.execAsync('DELETE FROM reports_cache;');
  for (const r of reports) {
    await database.runAsync(
      `INSERT INTO reports_cache
        (id, title, description, photo_uri, latitude, longitude, status, user_id, user_name, created_at, synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1);`,
      [r.id, r.title, r.description, r.photo_uri,
       r.latitude, r.longitude, r.status,
       r.user_id, r.user_name, r.created_at]
    );
  }
};

export const getCachedReports = async (): Promise<any[]> => {
  const database = await getDB();
  return await database.getAllAsync(
    'SELECT * FROM reports_cache ORDER BY created_at DESC;'
  );
};

// ── PENDING QUEUE OPERATIONS ──────────────────────────

export const savePendingReport = async (report: {
  title: string;
  description: string;
  photo_uri: string | null;
  latitude: number;
  longitude: number;
}): Promise<void> => {
  const database = await getDB();
  await database.runAsync(
    `INSERT INTO pending_reports (title, description, photo_uri, latitude, longitude)
     VALUES (?, ?, ?, ?, ?);`,
    [report.title, report.description, report.photo_uri,
     report.latitude, report.longitude]
  );
};

export const getPendingReports = async (): Promise<any[]> => {
  const database = await getDB();
  return await database.getAllAsync(
    'SELECT * FROM pending_reports ORDER BY local_id ASC;'
  );
};

export const deletePendingReport = async (localId: number): Promise<void> => {
  const database = await getDB();
  await database.runAsync(
    'DELETE FROM pending_reports WHERE local_id = ?;',
    [localId]
  );
};

export const getPendingCount = async (): Promise<number> => {
  const database = await getDB();
  const result = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM pending_reports;'
  );
  return result?.count ?? 0;
};
