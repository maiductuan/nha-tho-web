const fs = require('fs');
const path = require('path');

let envLoaded = false;

function loadDotEnv(envFilePath = path.join(__dirname, '.env')) {
  if (envLoaded) return;
  envLoaded = true;

  if (!fs.existsSync(envFilePath)) return;

  try {
    const raw = fs.readFileSync(envFilePath, 'utf8');
    const lines = raw.split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const normalized = line.startsWith('export ') ? line.slice(7).trim() : line;
      const eqIdx = normalized.indexOf('=');
      if (eqIdx <= 0) continue;

      const key = normalized.slice(0, eqIdx).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
      if (process.env[key] !== undefined) continue;

      let val = normalized.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      } else {
        const inlineCommentIdx = val.indexOf(' #');
        if (inlineCommentIdx !== -1) {
          val = val.slice(0, inlineCommentIdx).trim();
        }
      }

      process.env[key] = val;
    }
  } catch (_e) {}
}

loadDotEnv();

module.exports = { loadDotEnv };
