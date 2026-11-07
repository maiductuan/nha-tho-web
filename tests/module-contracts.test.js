/**
 * Automated Module Graph & Export Contract Verification Suite.
 *
 * Verifies across all 167 JavaScript files (Backend CommonJS + 3D Web ES Modules + Admin ES Modules):
 * 1. Every relative `require(...)` and `import ... from '...'` resolves to an existing file.
 * 2. Every destructured CommonJS import (`const { a, b } = require('./...')`) exists on the target `module.exports`.
 * 3. Every named ES Module import (`import { a, b } from './...'`) is exported by the target ES module
 *    (either directly or transitively via `export { ... } from` / `export * from`).
 *
 * @module tests/module-contracts.test
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const PUBLIC_JS_DIR = path.join(ROOT_DIR, 'public', 'js');
const ADMIN_VIEWS_DIR = path.join(ROOT_DIR, 'admin_views');

/**
 * Recursively collects all `.js` files inside `dirPath`.
 *
 * @param {string} dirPath - Directory to scan
 * @param {string[]} [acc=[]] - Accumulator array
 * @returns {string[]} Absolute file paths
 */
function collectJsFiles(dirPath, acc = []) {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(fullPath, acc);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      acc.push(fullPath);
    }
  }
  return acc;
}

/**
 * Strips block and line comments from source code before regex parsing.
 *
 * @param {string} code - Raw JS source code
 * @returns {string} Source code without comments
 */
function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

/**
 * Collects all exported symbol names from an ES module file (including re-exports).
 *
 * @param {string} filePath - Absolute ES module path
 * @param {Set<string>} [visited=new Set()] - Cycle guard
 * @returns {Set<string>} Exported symbol names
 */
function getEsModuleExports(filePath, visited = new Set()) {
  const exported = new Set();
  if (visited.has(filePath) || !fs.existsSync(filePath)) return exported;
  visited.add(filePath);

  const src = stripComments(fs.readFileSync(filePath, 'utf8'));
  const dir = path.dirname(filePath);

  // 1. Direct declarations: export function X, export async function X, export class X, export const/let/var X
  const declRe = /\bexport\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z0-9_$]+)/g;
  let m;
  while ((m = declRe.exec(src)) !== null) {
    exported.add(m[1]);
  }

  // 2. Named export blocks: export { a, b as c } (optional: from './other.js')
  const namedBlockRe = /\bexport\s*\{([^}]+)\}(?:\s*from\s*['"]([^'"]+)['"])?/g;
  while ((m = namedBlockRe.exec(src)) !== null) {
    const items = m[1].split(',');
    for (const rawItem of items) {
      const clean = rawItem.trim();
      if (!clean) continue;
      const parts = clean.split(/\s+as\s+/);
      const exportedName = (parts[1] || parts[0]).trim();
      if (exportedName) exported.add(exportedName);
    }
  }

  // 3. Wildcard re-exports: export * from './other.js'
  const starRe = /\bexport\s*\*\s*from\s*['"]([^'"]+)['"]/g;
  while ((m = starRe.exec(src)) !== null) {
    const spec = m[1];
    if (spec.startsWith('.')) {
      const targetPath = path.resolve(dir, spec);
      for (const sym of getEsModuleExports(targetPath, visited)) {
        exported.add(sym);
      }
    }
  }

  return exported;
}

/**
 * Parses all relative `import` statements in an ES module file.
 *
 * @param {string} filePath - Absolute ES module path
 * @returns {Array<{specifier: string, resolvedPath: string, namedImports: string[]}>}
 */
function parseEsModuleImports(filePath) {
  const src = stripComments(fs.readFileSync(filePath, 'utf8'));
  const dir = path.dirname(filePath);
  const imports = [];

  const importRe = /\bimport\s+(?:([A-Za-z0-9_$]+)\s*,?\s*)?(?:\{([^}]*)\})?(?:\*\s+as\s+[A-Za-z0-9_$]+)?\s*from\s*['"]([^'"]+)['"]/g;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const namedClause = m[2] || '';
    const specifier = m[3];
    if (!specifier.startsWith('.')) continue;

    const cleanSpec = specifier.split('?')[0];
    const resolvedPath = path.resolve(dir, cleanSpec);
    const namedImports = [];
    for (const part of namedClause.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const [origName] = trimmed.split(/\s+as\s+/);
      if (origName && origName.trim()) {
        namedImports.push(origName.trim());
      }
    }
    imports.push({ specifier, resolvedPath, namedImports });
  }
  return imports;
}

test('Backend CommonJS module graph & destructured require contracts (server.js + src/**)', () => {
  const backendFiles = [path.join(ROOT_DIR, 'server.js'), ...collectJsFiles(SRC_DIR)];
  const destructuredReqRe = /const\s*\{([^}]+)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g;
  const mismatches = [];

  for (const file of backendFiles) {
    const relFile = path.relative(ROOT_DIR, file);
    const src = stripComments(fs.readFileSync(file, 'utf8'));
    let m;
    while ((m = destructuredReqRe.exec(src)) !== null) {
      const clause = m[1];
      const spec = m[2];
      if (!spec.startsWith('.')) continue;

      const targetMod = require(path.resolve(path.dirname(file), spec));
      for (const rawField of clause.split(',')) {
        const clean = rawField.trim();
        if (!clean) continue;
        const [propPart] = clean.split(':');
        const [propName] = propPart.trim().split('=');
        const symbol = propName.trim();
        if (symbol && targetMod[symbol] === undefined) {
          mismatches.push(`${relFile} requires missing symbol "${symbol}" from "${spec}"`);
        }
      }
    }
  }

  assert.deepEqual(mismatches, [], `Backend CommonJS export mismatches:\n${mismatches.join('\n')}`);
});

test('3D Frontend ES module graph & named import/export contracts (public/js/**)', () => {
  const frontendFiles = collectJsFiles(PUBLIC_JS_DIR);
  const errors = [];

  for (const file of frontendFiles) {
    const relFile = path.relative(ROOT_DIR, file);
    const imports = parseEsModuleImports(file);
    for (const imp of imports) {
      if (!fs.existsSync(imp.resolvedPath)) {
        errors.push(`${relFile} imports non-existent file "${imp.specifier}"`);
        continue;
      }
      const targetExports = getEsModuleExports(imp.resolvedPath);
      for (const sym of imp.namedImports) {
        if (!targetExports.has(sym)) {
          errors.push(`${relFile} imports missing symbol "${sym}" from "${imp.specifier}"`);
        }
      }
    }
  }

  assert.deepEqual(errors, [], `3D Frontend ES module mismatches:\n${errors.join('\n')}`);
});

test('Admin Dashboard ES module graph & named import/export contracts (admin_views/**)', () => {
  const adminFiles = collectJsFiles(ADMIN_VIEWS_DIR);
  const errors = [];

  for (const file of adminFiles) {
    const relFile = path.relative(ROOT_DIR, file);
    const imports = parseEsModuleImports(file);
    for (const imp of imports) {
      if (!fs.existsSync(imp.resolvedPath)) {
        errors.push(`${relFile} imports non-existent file "${imp.specifier}"`);
        continue;
      }
      const targetExports = getEsModuleExports(imp.resolvedPath);
      for (const sym of imp.namedImports) {
        if (!targetExports.has(sym)) {
          errors.push(`${relFile} imports missing symbol "${sym}" from "${imp.specifier}"`);
        }
      }
    }
  }

  assert.deepEqual(errors, [], `Admin ES module mismatches:\n${errors.join('\n')}`);
});
