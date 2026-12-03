'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');

function loadDotEnv(filePath = ENV_PATH) {
  if (!fs.existsSync(filePath)) return;

  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const separator = line.indexOf('=');
    if (separator < 1) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) process.env[key] = value;
  }
}

function upsertEnvValues(values, filePath = ENV_PATH) {
  const existing = fs.existsSync(filePath)
    ? fs.readFileSync(filePath, 'utf8')
    : '';
  const lines = existing.split(/\r?\n/);
  const seen = new Set();

  const updated = lines.map((line) => {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match || !(match[1] in values)) return line;

    const key = match[1];
    const value = values[key];
    if (String(value).includes('\n') || String(value).includes('\r')) {
      throw new Error(`Environment value cannot contain newlines: ${key}`);
    }
    seen.add(key);
    return `${key}=${value}`;
  });

  for (const [key, value] of Object.entries(values)) {
    if (seen.has(key)) continue;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      throw new Error(`Invalid environment key: ${key}`);
    }
    if (String(value).includes('\n') || String(value).includes('\r')) {
      throw new Error(`Environment value cannot contain newlines: ${key}`);
    }
    updated.push(`${key}=${value}`);
  }

  while (updated.length > 0 && updated[updated.length - 1] === '') {
    updated.pop();
  }

  fs.writeFileSync(filePath, `${updated.join('\n')}\n`, 'utf8');
}

module.exports = {
  ROOT,
  ENV_PATH,
  loadDotEnv,
  upsertEnvValues,
};
