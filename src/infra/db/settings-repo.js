/**
 * Application settings & JSONB key-value state repository (`app_settings`).
 * Persists church web settings across PostgreSQL, Redis cache, and `settings.json` fallback.
 *
 * @module src/infra/db/settings-repo
 */
'use strict';

const fs = require('fs');
const {
  cacheGetJson,
  cacheSetJson
} = require('../redis');
const { SETTINGS_JSON_PATH } = require('./db-config');
const { pool } = require('./pool');

/** Redis cache identifier for persisted church web settings */
const CHURCH_SETTINGS_CACHE_ID = 'settings:church_web_settings';

/** Redis cache TTL in seconds for church web settings (1 hour) */
const SETTINGS_CACHE_TTL_SEC = 3600;

/**
 * Reads `church_web_settings` from PostgreSQL `app_settings` table.
 *
 * @returns {Promise<object|null>} Parsed settings object or null
 */
async function readSettingsFromDb() {
  try {
    const res = await pool.query(
      `SELECT value_json FROM app_settings WHERE key = 'church_web_settings' LIMIT 1`
    );
    if (res.rowCount > 0 && res.rows[0].value_json) {
      const val = res.rows[0].value_json;
      return typeof val === 'string' ? JSON.parse(val) : val;
    }
  } catch (_err) {
    // Fall back to settings.json if DB query fails
  }
  return null;
}

/**
 * Reads `settings.json` from disk as a fallback when DB has no persisted settings.
 *
 * @returns {Promise<object|null>} Parsed settings object or null
 */
async function readSettingsFromDiskFallback() {
  try {
    const rawJson = await fs.promises.readFile(SETTINGS_JSON_PATH, 'utf8');
    return JSON.parse(rawJson);
  } catch (_err) {
    // Return null if fallback file does not exist
    return null;
  }
}

/**
 * Loads persisted church web settings merged over `defaults`.
 * Checks Redis first, then PostgreSQL, then `data/settings.json`.
 *
 * @param {object} [defaults={}] - Default settings object
 * @returns {Promise<object>} Merged settings object
 */
async function loadPersistedSettings(defaults = {}) {
  const cached = await cacheGetJson(CHURCH_SETTINGS_CACHE_ID);
  if (cached && typeof cached === 'object') {
    return { ...defaults, ...cached };
  }

  const loaded = (await readSettingsFromDb()) || (await readSettingsFromDiskFallback());
  if (loaded && typeof loaded === 'object') {
    await cacheSetJson(CHURCH_SETTINGS_CACHE_ID, loaded, SETTINGS_CACHE_TTL_SEC);
    return { ...defaults, ...loaded };
  }
  return { ...defaults };
}

/**
 * Persists church web settings to PostgreSQL, Redis cache, and `data/settings.json`.
 *
 * @param {object} [settings={}] - Settings object to save
 * @returns {Promise<void>}
 */
async function savePersistedSettings(settings = {}) {
  const json = JSON.stringify(settings, null, 2);
  const now = Date.now();
  await pool.query(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES ('church_web_settings', $1::jsonb, $2)
     ON CONFLICT (key) DO UPDATE SET
       value_json = EXCLUDED.value_json,
       updated_at = EXCLUDED.updated_at`,
    [json, now]
  );
  await cacheSetJson(CHURCH_SETTINGS_CACHE_ID, settings, SETTINGS_CACHE_TTL_SEC);
  try {
    await fs.promises.writeFile(SETTINGS_JSON_PATH, json, 'utf8');
  } catch (_err) {
    // Ignore local file backup write error
  }
}

/**
 * Loads an arbitrary JSON state value by key from `app_settings`.
 *
 * @param {string} stateName - Settings key identifier
 * @param {unknown} [fallback=null] - Fallback value when missing
 * @returns {Promise<any>} Parsed state value or fallback
 */
async function loadAppStateJson(stateName, fallback = null) {
  const cleanName = String(stateName || '').trim();
  if (!cleanName) return fallback;
  try {
    const res = await pool.query(
      `SELECT value_json FROM app_settings WHERE key = $1 LIMIT 1`,
      [cleanName]
    );
    const val = res.rowCount > 0 ? res.rows[0].value_json : undefined;
    if (val !== undefined && val !== null) {
      return typeof val === 'string' ? JSON.parse(val) : val;
    }
  } catch (_err) {
    // Return fallback on DB/parse error
  }
  return fallback;
}

/**
 * Saves an arbitrary JSON state value by key into `app_settings`.
 *
 * @param {string} stateName - Settings key identifier
 * @param {unknown} data - JSON-serializable value
 * @returns {Promise<void>}
 */
async function saveAppStateJson(stateName, data) {
  const cleanName = String(stateName || '').trim();
  if (!cleanName) return;
  const json = JSON.stringify(data ?? {});
  const now = Date.now();
  await pool.query(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES ($1, $2::jsonb, $3)
     ON CONFLICT (key) DO UPDATE SET
       value_json = EXCLUDED.value_json,
       updated_at = EXCLUDED.updated_at`,
    [cleanName, json, now]
  );
}

module.exports = {
  loadPersistedSettings,
  savePersistedSettings,
  loadAppStateJson,
  saveAppStateJson
};
