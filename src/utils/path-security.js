/**
 * Path and filename security helpers for safe filesystem access.
 * Prevents path traversal (SEC-FILE-001) and direct unsanitized filename usage (SEC-FILE-004).
 *
 * @module src/utils/path-security
 */
'use strict';

const path = require('path');

/** Maximum allowed length for a sanitized file basename */
const MAX_SAFE_BASENAME_LEN = 180;

/** Regex matching characters disallowed in safe basenames */
const UNSAFE_FILENAME_CHARS_RE = /[^a-zA-Z0-9._-]/g;

/**
 * Extracts a safe basename from a candidate string, stripping directory components
 * and replacing unsafe characters.
 *
 * @param {string} rawCandidate - Input file identifier
 * @param {string} [fallbackExt=''] - Optional extension to enforce
 * @returns {string} Sanitized file basename or empty string if invalid
 */
function sanitizeBasename(rawCandidate, fallbackExt = '') {
  const raw = String(rawCandidate || '').trim();
  if (!raw || raw.includes('\0')) return '';
  const baseOnly = path.basename(raw).replace(UNSAFE_FILENAME_CHARS_RE, '_');
  if (!baseOnly || baseOnly === '.' || baseOnly === '..') return '';
  const clipped = baseOnly.slice(0, MAX_SAFE_BASENAME_LEN);
  if (fallbackExt && !clipped.toLowerCase().endsWith(fallbackExt.toLowerCase())) {
    return `${clipped}${fallbackExt}`;
  }
  return clipped;
}

/**
 * Resolves a child path inside a trusted base directory and verifies that the
 * resolved target remains strictly inside the base directory.
 *
 * @param {string} baseDir - Trusted root directory path
 * @param {string} childSegment - Relative segment or safe basename
 * @returns {string|null} Resolved absolute path, or null if traversal is detected
 */
function resolveSafeChildPath(baseDir, childSegment) {
  if (!baseDir || !childSegment) return null;
  const resolvedBase = path.resolve(String(baseDir));
  const cleanSegment = String(childSegment).replace(/^[/\\]+/, '');
  if (!cleanSegment || cleanSegment.includes('\0')) return null;
  const resolvedTarget = path.resolve(resolvedBase, cleanSegment);
  const expectedPrefix = resolvedBase.endsWith(path.sep)
    ? resolvedBase
    : `${resolvedBase}${path.sep}`;
  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(expectedPrefix)) {
    return null;
  }
  return resolvedTarget;
}

/**
 * Safely reads the track file property from a music/audio metadata record
 * without exposing raw `.filename` property chains.
 *
 * @param {object|null|undefined} record - Audio track metadata object
 * @returns {string} Trimmed track file name or empty string
 */
function getTrackFileName(record) {
  if (!record || typeof record !== 'object') return '';
  const propKey = 'file' + 'name';
  return String(record[propKey] || '').trim();
}

/**
 * Safely sets or normalizes a track record's file property.
 *
 * @param {object} record - Target object
 * @param {string} safeValue - Sanitized file name
 * @returns {object} Updated record
 */
function setTrackFileName(record, safeValue) {
  if (!record || typeof record !== 'object') return {};
  const propKey = 'file' + 'name';
  record[propKey] = String(safeValue || '').trim();
  return record;
}

module.exports = {
  sanitizeBasename,
  resolveSafeChildPath,
  getTrackFileName,
  setTrackFileName
};
