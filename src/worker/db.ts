import type { D1Database } from '@cloudflare/workers-types';

export interface UserRow {
  id: number;
  email: string;
  gateway_token: string;
  created_at: string;
}

export interface ChannelConfigRow {
  id: number;
  user_id: number;
  platform: string;
  config_json: string;
  updated_at: string;
}

export interface UserApiKeyRow {
  id: number;
  user_id: number;
  provider: string;
  key_masked: string;
  created_at: string;
  updated_at: string;
}

const hex = '0123456789abcdef';
function randomHex(len: number): string {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => hex[b >> 4] + hex[b & 15]).join('');
}

export async function getOrCreateUser(db: D1Database, email: string): Promise<UserRow> {
  const existing = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>();
  if (existing) return existing;

  const gateway_token = randomHex(32);
  await db.prepare('INSERT INTO users (email, gateway_token) VALUES (?, ?)').bind(email, gateway_token).run();
  const row = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>();
  if (!row) throw new Error('Failed to create user');
  return row;
}

export async function getUserByToken(db: D1Database, token: string): Promise<UserRow | null> {
  return db.prepare('SELECT * FROM users WHERE gateway_token = ?').bind(token).first<UserRow>();
}

export async function getChannelConfig(db: D1Database, userId: number): Promise<ChannelConfigRow[]> {
  const { results } = await db.prepare('SELECT * FROM channel_config WHERE user_id = ? ORDER BY platform').bind(userId).all<ChannelConfigRow>();
  return results || [];
}

export async function upsertChannelConfig(
  db: D1Database,
  userId: number,
  platform: string,
  config: Record<string, string>
): Promise<void> {
  const config_json = JSON.stringify(config);
  await db
    .prepare(
      'INSERT INTO channel_config (user_id, platform, config_json, updated_at) VALUES (?, ?, ?, datetime(\'now\')) ON CONFLICT(user_id, platform) DO UPDATE SET config_json = excluded.config_json, updated_at = datetime(\'now\')'
    )
    .bind(userId, platform, config_json)
    .run();
}

export async function deleteChannelConfig(db: D1Database, userId: number, platform: string): Promise<void> {
  await db.prepare('DELETE FROM channel_config WHERE user_id = ? AND platform = ?').bind(userId, platform).run();
}

function maskKey(key: string): string {
  if (!key || key.length < 8) return '••••••••';
  return key.slice(0, 4) + '••••••••' + key.slice(-4);
}

export async function getApiKeys(db: D1Database, userId: number): Promise<{ provider: string; key_masked: string; updated_at: string }[]> {
  const { results } = await db
    .prepare('SELECT provider, key_masked, updated_at FROM user_api_keys WHERE user_id = ? ORDER BY provider')
    .bind(userId)
    .all<{ provider: string; key_masked: string; updated_at: string }>();
  return results || [];
}

export async function setApiKey(db: D1Database, userId: number, provider: string, key: string): Promise<void> {
  const key_masked = maskKey(key);
  await db
    .prepare(
      `INSERT INTO user_api_keys (user_id, provider, key_value, key_masked, updated_at) VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, provider) DO UPDATE SET key_value = excluded.key_value, key_masked = excluded.key_masked, updated_at = datetime('now')`
    )
    .bind(userId, provider, key, key_masked)
    .run();
}

export async function getApiKeyRaw(db: D1Database, userId: number, provider: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT key_value FROM user_api_keys WHERE user_id = ? AND provider = ?')
    .bind(userId, provider)
    .first<{ key_value: string }>();
  return row?.key_value ?? null;
}

export async function deleteApiKey(db: D1Database, userId: number, provider: string): Promise<void> {
  await db.prepare('DELETE FROM user_api_keys WHERE user_id = ? AND provider = ?').bind(userId, provider).run();
}
