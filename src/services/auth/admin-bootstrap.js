/**
 * Initial Admin account bootstrapping, CSPRNG password generation, and
 * emergency ADMIN_FORCE_RESET support.
 *
 * @module src/services/auth/admin-bootstrap
 */
'use strict';

const fs = require('fs');
const crypto = require('crypto');
const {
  countAdminUsers,
  getAdminByUsername,
  createAdminUser,
  updateAdminCredentials,
  deleteAllAdminSessions,
  pruneExpiredAdminSessions
} = require('../../infra/db');
const { logServerEvent } = require('../../infra/logger');
const {
  SECRETS_DIR,
  INITIAL_CREDENTIALS_FILE,
  LEGACY_INITIAL_CREDENTIALS_FILE,
  DEFAULT_ADMIN_USERNAME,
  MIN_CONFIGURED_PASSWORD_LEN,
  SALT_BYTES,
  GENERATED_PW_BYTES,
  DIR_MODE_PRIVATE,
  FILE_MODE_PRIVATE
} = require('../../config/auth-config');
const { hashPassword } = require('./crypto-tokens');
const { getRegisteredIo, revokeSocketsByPredicate } = require('./socket-auth');

/**
 * Checks whether an environment-supplied ADMIN_PASSWORD meets minimum strength requirements.
 *
 * @param {string} pw - Candidate password string
 * @returns {boolean} True if strong enough to use without auto-generation
 */
function isStrongConfiguredAdminPassword(pw) {
  if (typeof pw !== 'string') return false;
  const trimmed = pw.trim();
  if (trimmed.length < MIN_CONFIGURED_PASSWORD_LEN) return false;
  if (trimmed === 'change_me_strong_password') return false;
  return !/^<CHANGE_ME/i.test(trimmed);
}

/**
 * Persists a freshly generated CSPRNG initial admin password to a mode-0600 file.
 *
 * @param {string} username - Admin username
 * @param {string} generatedPassword - Generated CSPRNG password
 * @returns {string|null} Path to credentials file or null on failure
 */
function persistGeneratedInitialCredentials(username, generatedPassword) {
  try {
    if (!fs.existsSync(SECRETS_DIR)) {
      fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: DIR_MODE_PRIVATE });
    }
    try {
      fs.chmodSync(SECRETS_DIR, DIR_MODE_PRIVATE);
    } catch (_err) {
      // Ignore chmod errors on platforms without POSIX mode support
    }
    const content = [
      '# TÀI KHOẢN QUẢN TRỊ VIÊN KHỞI TẠO TỰ ĐỘNG (CSPRNG)',
      '# Vui lòng đăng nhập /admin và đổi mật khẩu ngay (tệp này sẽ tự động bị xóa sau khi đổi mật khẩu).',
      `USERNAME=${username}`,
      `PASSWORD=${generatedPassword}`,
      `GENERATED_AT=${new Date().toISOString()}`,
      ''
    ].join('\n');
    fs.writeFileSync(INITIAL_CREDENTIALS_FILE, content, {
      encoding: 'utf8',
      mode: FILE_MODE_PRIVATE
    });
    try {
      fs.chmodSync(INITIAL_CREDENTIALS_FILE, FILE_MODE_PRIVATE);
    } catch (_err) {
      // Ignore chmod errors on Windows
    }
    return INITIAL_CREDENTIALS_FILE;
  } catch (_err) {
    // Return null if filesystem is read-only
    return null;
  }
}

/**
 * Asynchronously deletes the temporary initial admin credentials files if present.
 */
function removeInitialCredentialsFileIfExists() {
  fs.promises.unlink(INITIAL_CREDENTIALS_FILE).catch(() => {
    // File already removed or absent
  });
  fs.promises.unlink(LEGACY_INITIAL_CREDENTIALS_FILE).catch(() => {
    // Legacy file already removed or absent
  });
}

/**
 * Creates the initial administrator account when the database has zero admins.
 *
 * @param {string} envUser - Configured username
 * @param {string} envPass - Configured password from environment
 * @returns {Promise<object>} Creation summary
 */
async function createFirstAdminAccount(envUser, envPass) {
  const useEnvPass = isStrongConfiguredAdminPassword(envPass);
  const initialPassword = useEnvPass
    ? envPass
    : crypto.randomBytes(GENERATED_PW_BYTES).toString('base64url');
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const hash = await hashPassword(initialPassword, salt);
  await createAdminUser({
    username: envUser,
    passwordSalt: salt,
    passwordHash: hash,
    role: 'admin'
  });

  const credentialsFile = useEnvPass
    ? null
    : persistGeneratedInitialCredentials(envUser, initialPassword);

  return {
    created: true,
    username: envUser,
    generatedPassword: useEnvPass ? null : initialPassword,
    credentialsFile
  };
}

/**
 * Forces a password reset on the configured administrator account when
 * `ADMIN_FORCE_RESET=1` is set alongside a strong `ADMIN_PASSWORD`.
 *
 * @param {string} envUser - Target admin username
 * @param {string} envPass - Strong replacement password
 * @returns {Promise<object>} Reset summary
 */
async function forceResetAdminAccount(envUser, envPass) {
  if (!isStrongConfiguredAdminPassword(envPass)) {
    logServerEvent({
      level: 'WARN',
      category: 'admin_auth',
      event: 'force_reset_skipped',
      message:
        'Bỏ qua ADMIN_FORCE_RESET=1 vì ADMIN_PASSWORD chưa đủ độ mạnh (yêu cầu >= 10 ký tự).'
    });
    return { created: false, reset: false, username: envUser };
  }
  const existing = await getAdminByUsername(envUser);
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const hash = await hashPassword(envPass, salt);
  if (existing) {
    await updateAdminCredentials({
      id: existing.id,
      username: envUser,
      passwordSalt: salt,
      passwordHash: hash
    });
  } else {
    await createAdminUser({
      username: envUser,
      passwordSalt: salt,
      passwordHash: hash,
      role: 'admin'
    });
  }
  await deleteAllAdminSessions();
  const io = getRegisteredIo();
  if (io) {
    revokeSocketsByPredicate(io, () => true);
  }
  removeInitialCredentialsFileIfExists();
  return {
    created: false,
    reset: true,
    username: envUser
  };
}

/**
 * Ensures at least one Admin account exists in the database and applies
 * optional `ADMIN_FORCE_RESET=1` credential rotation on boot.
 *
 * @returns {Promise<object>} Bootstrap status descriptor
 */
async function ensureInitialAdminAccount() {
  await pruneExpiredAdminSessions();

  const rawEnvUser = String(process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME).trim();
  const envUser = rawEnvUser || DEFAULT_ADMIN_USERNAME;
  const envPass = String(process.env.ADMIN_PASSWORD || '');
  const totalAdmins = await countAdminUsers();

  if (totalAdmins === 0) {
    return createFirstAdminAccount(envUser, envPass);
  }

  if (process.env.ADMIN_FORCE_RESET === '1') {
    return forceResetAdminAccount(envUser, envPass);
  }

  return { created: false, username: envUser };
}

module.exports = {
  isStrongConfiguredAdminPassword,
  persistGeneratedInitialCredentials,
  removeInitialCredentialsFileIfExists,
  ensureInitialAdminAccount
};
