import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { MongoClient } from 'mongodb';
import mysql from 'mysql2/promise';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  DEFAULT_PORTFOLIO_DATA,
  normalizePortfolioData,
  type PortfolioDatabase,
  type SubmittedInquiry,
} from '../src/data/portfolioData.ts';
import type { OAuthAdminUser } from './oauthHelpers.ts';

export type StorageEngine = 'mongodb' | 'mysql' | 'local-nosql';

const IS_READONLY_FS = Boolean(process.env['VERCEL']);
const DATA_DIR = IS_READONLY_FS
  ? path.join('/tmp', 'portfolio-data')
  : path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio-db.json');
const INQUIRIES_FILE = path.join(DATA_DIR, 'inquiries.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const AUTH_SESSIONS_FILE = path.join(DATA_DIR, 'auth-sessions.json');

let mongoClientPromise: Promise<MongoClient> | null = null;
let mysqlPool: Pool | null = null;
let mysqlInitialized = false;
let externalFallbackActive = false;
let fallbackLogged = false;

export function getConfiguredEngine(): StorageEngine {
  const forced = process.env['STORAGE_ENGINE']?.trim().toLowerCase();
  if (forced === 'local-nosql') return 'local-nosql';
  if (forced === 'mongodb' && process.env['MONGODB_URI']?.trim()) return 'mongodb';
  if (
    forced === 'mysql' &&
    process.env['MYSQL_HOST']?.trim() &&
    process.env['MYSQL_DATABASE']?.trim()
  ) {
    return 'mysql';
  }

  if (process.env['MONGODB_URI'] && process.env['MONGODB_URI'].trim().length > 0) {
    return 'mongodb';
  }
  if (
    process.env['MYSQL_HOST'] &&
    process.env['MYSQL_HOST'].trim().length > 0 &&
    process.env['MYSQL_DATABASE'] &&
    process.env['MYSQL_DATABASE'].trim().length > 0
  ) {
    return 'mysql';
  }
  return 'local-nosql';
}

export function getStorageEngine(): StorageEngine {
  if (externalFallbackActive) return 'local-nosql';
  return getConfiguredEngine();
}

function activateLocalFallback(engine: StorageEngine, error: unknown): void {
  externalFallbackActive = true;
  if (!fallbackLogged) {
    fallbackLogged = true;
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(
      `[db] Configured ${engine} database is unreachable (${msg}). Falling back to local NoSQL storage.`
    );
  }
  if (mysqlPool) {
    void mysqlPool.end().catch(() => {});
    mysqlPool = null;
    mysqlInitialized = false;
  }
  mongoClientPromise = null;
}

async function withExternalFallback<T>(
  engine: StorageEngine,
  externalFn: () => Promise<T>,
  localFn: () => Promise<T>
): Promise<T> {
  if (engine === 'local-nosql' || externalFallbackActive) {
    return localFn();
  }
  try {
    return await externalFn();
  } catch (error) {
    activateLocalFallback(engine, error);
    return localFn();
  }
}

async function getMongoDb() {
  const uri = process.env['MONGODB_URI']!.trim();
  if (!mongoClientPromise) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500,
    });
    mongoClientPromise = client.connect();
  }
  const client = await mongoClientPromise;
  const dbName = (process.env['MONGODB_DB_NAME'] || 'portfolio_cms').trim();
  return client.db(dbName);
}

async function getMysqlPool(): Promise<Pool> {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      host: process.env['MYSQL_HOST']!.trim(),
      port: Number(process.env['MYSQL_PORT']) || 3306,
      user: process.env['MYSQL_USER']?.trim() || 'root',
      password: process.env['MYSQL_PASSWORD'] || '',
      database: process.env['MYSQL_DATABASE']!.trim(),
      waitForConnections: true,
      connectionLimit: 5,
      connectTimeout: 2500,
    });
  }

  if (!mysqlInitialized) {
    await mysqlPool.execute(`
      CREATE TABLE IF NOT EXISTS portfolio_documents (
        doc_key VARCHAR(64) PRIMARY KEY,
        payload LONGTEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await mysqlPool.execute(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL,
        subject VARCHAR(160) NOT NULL,
        message TEXT NOT NULL,
        submitted_at VARCHAR(64) NOT NULL,
        created_at BIGINT NOT NULL
      )
    `);
    await mysqlPool.execute(`
      CREATE TABLE IF NOT EXISTS uploaded_assets (
        filename VARCHAR(64) PRIMARY KEY,
        mime VARCHAR(64) NOT NULL,
        data_base64 LONGTEXT NOT NULL,
        created_at BIGINT NOT NULL
      )
    `);
    await mysqlPool.execute(`
      CREATE TABLE IF NOT EXISTS admin_config (
        config_key VARCHAR(64) PRIMARY KEY,
        config_value TEXT NOT NULL
      )
    `);
    await mysqlPool.execute(`
      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash VARCHAR(64) PRIMARY KEY,
        user_json TEXT NOT NULL,
        expires_at BIGINT NOT NULL
      )
    `);
    mysqlInitialized = true;
  }

  return mysqlPool;
}

async function ensureLocalDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readLocalJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeLocalJson(filePath: string, value: unknown): Promise<void> {
  await ensureLocalDir();
  const tempPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

export async function readPortfolio(): Promise<PortfolioDatabase> {
  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const col = db.collection<{ _id: string; data: PortfolioDatabase }>('portfolio_content');
        const doc = await col.findOne({ _id: 'main' });
        if (doc?.data) return normalizePortfolioData(doc.data);
        await col.updateOne(
          { _id: 'main' },
          { $setOnInsert: { _id: 'main', data: DEFAULT_PORTFOLIO_DATA } },
          { upsert: true }
        );
        return DEFAULT_PORTFOLIO_DATA;
      }

      const pool = await getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT payload FROM portfolio_documents WHERE doc_key = ?',
        ['main']
      );
      if (rows.length > 0 && typeof rows[0].payload === 'string') {
        return normalizePortfolioData(JSON.parse(rows[0].payload) as Partial<PortfolioDatabase>);
      }
      await pool.execute(
        'INSERT INTO portfolio_documents (doc_key, payload) VALUES (?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)',
        ['main', JSON.stringify(DEFAULT_PORTFOLIO_DATA)]
      );
      return DEFAULT_PORTFOLIO_DATA;
    },
    async () => {
      const existing = await readLocalJson<Partial<PortfolioDatabase> | null>(PORTFOLIO_FILE, null);
      if (existing) return normalizePortfolioData(existing);
      await writeLocalJson(PORTFOLIO_FILE, DEFAULT_PORTFOLIO_DATA);
      return DEFAULT_PORTFOLIO_DATA;
    }
  );
}

export async function writePortfolio(data: PortfolioDatabase): Promise<PortfolioDatabase> {
  const engine = getStorageEngine();
  const payload: PortfolioDatabase = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const col = db.collection<{ _id: string; data: PortfolioDatabase }>('portfolio_content');
        await col.updateOne({ _id: 'main' }, { $set: { data: payload } }, { upsert: true });
        return payload;
      }

      const pool = await getMysqlPool();
      await pool.execute(
        'INSERT INTO portfolio_documents (doc_key, payload) VALUES (?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)',
        ['main', JSON.stringify(payload)]
      );
      return payload;
    },
    async () => {
      await writeLocalJson(PORTFOLIO_FILE, payload);
      return payload;
    }
  );
}

export async function listInquiries(): Promise<SubmittedInquiry[]> {
  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        return db
          .collection<SubmittedInquiry & { createdAt?: number }>('inquiries')
          .find({}, { projection: { _id: 0, createdAt: 0 } })
          .sort({ createdAt: -1 })
          .limit(100)
          .toArray();
      }

      const pool = await getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, name, email, subject, message, submitted_at AS submittedAt FROM inquiries ORDER BY created_at DESC LIMIT 100'
      );
      return rows as SubmittedInquiry[];
    },
    async () => readLocalJson<SubmittedInquiry[]>(INQUIRIES_FILE, [])
  );
}

export async function createInquiry(inquiry: SubmittedInquiry): Promise<SubmittedInquiry> {
  const engine = getStorageEngine();
  const createdAt = Date.now();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        await db.collection('inquiries').insertOne({ ...inquiry, createdAt });
        return inquiry;
      }

      const pool = await getMysqlPool();
      await pool.execute(
        'INSERT INTO inquiries (id, name, email, subject, message, submitted_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          inquiry.id,
          inquiry.name,
          inquiry.email,
          inquiry.subject,
          inquiry.message,
          inquiry.submittedAt,
          createdAt,
        ]
      );
      return inquiry;
    },
    async () => {
      const current = await readLocalJson<SubmittedInquiry[]>(INQUIRIES_FILE, []);
      const updated = [inquiry, ...current].slice(0, 100);
      await writeLocalJson(INQUIRIES_FILE, updated);
      return inquiry;
    }
  );
}

export async function removeInquiry(id: string | 'all'): Promise<void> {
  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        if (id === 'all') {
          await db.collection('inquiries').deleteMany({});
        } else {
          await db.collection('inquiries').deleteOne({ id });
        }
        return;
      }

      const pool = await getMysqlPool();
      if (id === 'all') {
        await pool.execute('DELETE FROM inquiries');
      } else {
        await pool.execute('DELETE FROM inquiries WHERE id = ?', [id]);
      }
    },
    async () => {
      if (id === 'all') {
        await writeLocalJson(INQUIRIES_FILE, []);
      } else {
        const current = await readLocalJson<SubmittedInquiry[]>(INQUIRIES_FILE, []);
        await writeLocalJson(
          INQUIRIES_FILE,
          current.filter((item) => item.id !== id)
        );
      }
    }
  );
}

export async function saveUploadedAsset(
  filename: string,
  mime: string,
  buffer: Buffer
): Promise<void> {
  const engine = getStorageEngine();
  const dataBase64 = buffer.toString('base64');

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        await db.collection<{ _id: string; mime: string; dataBase64: string; createdAt: number }>(
          'uploaded_assets'
        ).updateOne(
          { _id: filename },
          { $set: { mime, dataBase64, createdAt: Date.now() } },
          { upsert: true }
        );
        return;
      }

      const pool = await getMysqlPool();
      await pool.execute(
        'INSERT INTO uploaded_assets (filename, mime, data_base64, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE mime = VALUES(mime), data_base64 = VALUES(data_base64)',
        [filename, mime, dataBase64, Date.now()]
      );
    },
    async () => {
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        throw new Error('Invalid upload path.');
      }
      await fs.writeFile(targetPath, buffer);
    }
  );
}

export async function readUploadedAsset(
  filename: string
): Promise<{ mime: string; buffer: Buffer } | null> {
  const ext = path.extname(filename).toLowerCase();
  const fallbackMime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const doc = await db
          .collection<{ _id: string; mime: string; dataBase64: string }>('uploaded_assets')
          .findOne({ _id: filename });
        if (!doc) return null;
        return {
          mime: doc.mime || fallbackMime,
          buffer: Buffer.from(doc.dataBase64, 'base64'),
        };
      }

      const pool = await getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT mime, data_base64 AS dataBase64 FROM uploaded_assets WHERE filename = ?',
        [filename]
      );
      if (rows.length === 0 || typeof rows[0].dataBase64 !== 'string') {
        return null;
      }
      return {
        mime: String(rows[0].mime || fallbackMime),
        buffer: Buffer.from(rows[0].dataBase64, 'base64'),
      };
    },
    async () => {
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        return null;
      }
      try {
        const buffer = await fs.readFile(targetPath);
        return { mime: fallbackMime, buffer };
      } catch {
        return null;
      }
    }
  );
}

export async function readAdminPasswordHash(): Promise<string | null> {
  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const doc = await db
          .collection<{ _id: string; passwordHash: string }>('admin_config')
          .findOne({ _id: 'admin' });
        return doc?.passwordHash || null;
      }

      const pool = await getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT config_value FROM admin_config WHERE config_key = ?',
        ['password_hash']
      );
      return rows.length > 0 && typeof rows[0].config_value === 'string'
        ? rows[0].config_value
        : null;
    },
    async () => {
      const authDoc = await readLocalJson<{ passwordHash?: string } | null>(ADMIN_AUTH_FILE, null);
      return authDoc?.passwordHash || null;
    }
  );
}

export async function saveAdminPasswordHashOnce(passwordHash: string): Promise<boolean> {
  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const col = db.collection<{ _id: string; passwordHash: string }>('admin_config');
        const result = await col.updateOne(
          { _id: 'admin' },
          { $setOnInsert: { _id: 'admin', passwordHash } },
          { upsert: true }
        );
        return result.upsertedCount > 0;
      }

      const pool = await getMysqlPool();
      const [result] = await pool.execute<ResultSetHeader>(
        'INSERT IGNORE INTO admin_config (config_key, config_value) VALUES (?, ?)',
        ['password_hash', passwordHash]
      );
      return result.affectedRows > 0;
    },
    async () => {
      const existing = await readLocalJson<{ passwordHash?: string } | null>(ADMIN_AUTH_FILE, null);
      if (existing?.passwordHash) return false;
      await writeLocalJson(ADMIN_AUTH_FILE, { passwordHash });
      return true;
    }
  );
}

interface StoredAuthSession {
  _id: string;
  user: OAuthAdminUser;
  expiresAt: number;
  createdAt: number;
}

export async function saveAuthSession(
  tokenHash: string,
  user: OAuthAdminUser,
  expiresAt: number
): Promise<void> {
  const engine = getStorageEngine();

  await withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const col = db.collection<StoredAuthSession>('auth_sessions');
        await col.updateOne(
          { _id: tokenHash },
          { $set: { user, expiresAt, createdAt: Date.now() } },
          { upsert: true }
        );
        void col.deleteMany({ expiresAt: { $lte: Date.now() } }).catch(() => {});
        return;
      }

      const pool = await getMysqlPool();
      await pool.execute(
        'INSERT INTO auth_sessions (token_hash, user_json, expires_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE user_json = VALUES(user_json), expires_at = VALUES(expires_at)',
        [tokenHash, JSON.stringify(user), expiresAt]
      );
      void pool.execute('DELETE FROM auth_sessions WHERE expires_at <= ?', [Date.now()]).catch(() => {});
    },
    async () => {
      const now = Date.now();
      const sessions = await readLocalJson<Record<string, { user: OAuthAdminUser; expiresAt: number }>>(
        AUTH_SESSIONS_FILE,
        {}
      );
      const cleaned: Record<string, { user: OAuthAdminUser; expiresAt: number }> = {};
      for (const [key, entry] of Object.entries(sessions)) {
        if (entry && typeof entry.expiresAt === 'number' && entry.expiresAt > now) {
          cleaned[key] = entry;
        }
      }
      cleaned[tokenHash] = { user, expiresAt };
      await writeLocalJson(AUTH_SESSIONS_FILE, cleaned);
    }
  );
}

export async function readAuthSession(tokenHash: string): Promise<OAuthAdminUser | null> {
  const engine = getStorageEngine();

  return withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        const col = db.collection<StoredAuthSession>('auth_sessions');
        const doc = await col.findOne({ _id: tokenHash });
        if (!doc) return null;
        if (typeof doc.expiresAt !== 'number' || doc.expiresAt <= Date.now()) {
          void col.deleteOne({ _id: tokenHash }).catch(() => {});
          return null;
        }
        return doc.user;
      }

      const pool = await getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT user_json AS userJson, expires_at AS expiresAt FROM auth_sessions WHERE token_hash = ?',
        [tokenHash]
      );
      if (rows.length === 0) return null;
      const expiresAt = Number(rows[0].expiresAt);
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        void pool.execute('DELETE FROM auth_sessions WHERE token_hash = ?', [tokenHash]).catch(() => {});
        return null;
      }
      if (typeof rows[0].userJson !== 'string') return null;
      return JSON.parse(rows[0].userJson) as OAuthAdminUser;
    },
    async () => {
      const sessions = await readLocalJson<Record<string, { user: OAuthAdminUser; expiresAt: number }>>(
        AUTH_SESSIONS_FILE,
        {}
      );
      const entry = sessions[tokenHash];
      if (!entry || typeof entry.expiresAt !== 'number' || entry.expiresAt <= Date.now()) {
        return null;
      }
      return entry.user;
    }
  );
}

export async function deleteAuthSession(tokenHash: string): Promise<void> {
  const engine = getStorageEngine();

  await withExternalFallback(
    engine,
    async () => {
      if (engine === 'mongodb') {
        const db = await getMongoDb();
        await db.collection<StoredAuthSession>('auth_sessions').deleteOne({ _id: tokenHash });
        return;
      }

      const pool = await getMysqlPool();
      await pool.execute('DELETE FROM auth_sessions WHERE token_hash = ?', [tokenHash]);
    },
    async () => {
      const sessions = await readLocalJson<Record<string, { user: OAuthAdminUser; expiresAt: number }>>(
        AUTH_SESSIONS_FILE,
        {}
      );
      if (tokenHash in sessions) {
        delete sessions[tokenHash];
        await writeLocalJson(AUTH_SESSIONS_FILE, sessions);
      }
    }
  );
}
