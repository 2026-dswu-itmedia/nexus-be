const { randomBytes } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const target = resolve(root, '.env');
if (existsSync(target)) {
  console.log('.env already exists; kept unchanged.');
} else {
  const start = new Date(Date.now() - 60000).toISOString();
  const end = new Date(Date.now() + 90 * 86400000).toISOString();
  const contents = readFileSync(resolve(root, '.env.example'), 'utf8')
    .replace(
      'replace-me-with-a-random-secret-at-least-32-characters',
      randomBytes(48).toString('hex'),
    )
    .replace('replace-me-db-password', randomBytes(24).toString('hex'))
    .replace('replace-me-root-password', randomBytes(24).toString('hex'))
    .replace('2026-11-20T00:00:00.000Z', start)
    .replaceAll('2026-11-23T09:00:00.000Z', end);
  writeFileSync(target, contents, {
    encoding: 'utf8',
    flag: 'wx',
    mode: 0o600,
  });
  console.log(
    'Created local .env with random credentials and a 90-day local coupon window.',
  );
}
