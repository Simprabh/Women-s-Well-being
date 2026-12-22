// Copies only known server settings from an existing, privately downloaded SafeStride .env.
// Preserves the working local Supabase browser settings and deployment-specific URLs.
// Usage: node scripts/restore-runtime-env.mjs PATH_TO_PRIVATE_CODESPACE_ENV
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import dotenv from 'dotenv';

const sourcePath = process.argv[2];
if (!sourcePath) throw new Error('Provide the private Codespaces .env file path.');
const target = path.resolve('.env');
const source = path.resolve(sourcePath);
if (source === target) throw new Error('The source must be a separate file.');
const original = fs.readFileSync(target, 'utf8');
const current = dotenv.parse(original);
const incoming = dotenv.parse(fs.readFileSync(source, 'utf8'));
const usable = value => Boolean(value?.trim() && !/^(?:YOUR_|MY_)/i.test(value.trim()) && !value.includes('your-project-ref'));
const localProject = current.VITE_SUPABASE_URL || current.SUPABASE_URL;
const remoteProject = incoming.VITE_SUPABASE_URL || incoming.SUPABASE_URL;
if (!usable(localProject) || !usable(remoteProject) || localProject.replace(/\/$/,'') !== remoteProject.replace(/\/$/, '')) {
  throw new Error('The source and local Supabase projects cannot be confirmed as identical. No changes were written.');
}
const keys = [
  'GEMINI_API_KEY','GEMINI_MODEL','GEMINI_SECONDARY_MODEL','GEMINI_MAX_OUTPUT_TOKENS','GEMINI_TIMEOUT_MS',
  'FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY','FIREBASE_SERVICE_ACCOUNT_JSON','FIREBASE_USE_ADC',
  'AI_MONITORING_DATABASE_URL','AI_MONITORING_DB_SSL_CA_PEM','SUPABASE_SERVICE_ROLE_KEY',
  'LOCATION_SHARE_HMAC_SECRET','RESEND_API_KEY','RESEND_FROM_EMAIL','CONTACT_INVITATION_TTL_HOURS','OVERPASS_API_URL'
];
const updated = [];
for (const key of keys) {
  if (usable(incoming[key])) { current[key] = incoming[key]; updated.push(key); }
}
// Quoting must preserve actual values including escaped and multiline private keys.
const encode = value => {
  for (const quote of ["'", '`', '"']) {
    if (!value.includes(quote)) {
      const encoded = quote + value + quote;
      if (dotenv.parse('K=' + encoded).K === value) return encoded;
    }
  }
  throw new Error('One configuration value cannot be safely re-encoded. No changes were written.');
};
const output = '# Restored private SafeStride runtime settings; keep this file out of Git.\n' +
  Object.entries(current).map(([key, value]) => key + '=' + encode(value)).join('\n') + '\n';
const roundtrip = dotenv.parse(output);
if (Object.keys(current).some(key => roundtrip[key] !== current[key])) throw new Error('Configuration validation failed. No changes were written.');
const ignored = fs.readFileSync('.gitignore', 'utf8').split(/\r?\n/).some(line => line.trim() === '.env' || line.trim() === '.env*');
if (!ignored) throw new Error('The local .gitignore does not explicitly exclude .env; no changes were written.');
const backup = path.join(os.homedir(), 'Downloads', 'SafeStride-local-env-backup-' + Date.now());
fs.writeFileSync(backup, original, { flag: 'wx', mode: 0o600 });
fs.writeFileSync(target, output, { mode: 0o600 });
console.log('Restored server setting names (values hidden):', updated.join(', '));
console.log('Original .env backed up outside the repository. APP_URL, PUBLIC_APP_URL and VITE_SUPABASE_* retained.');
for (const key of ['GEMINI_API_KEY','FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY','SUPABASE_SERVICE_ROLE_KEY','RESEND_API_KEY','LOCATION_SHARE_HMAC_SECRET']) {
  console.log(key + ': ' + (usable(current[key]) ? 'CONFIGURED' : 'MISSING OR PLACEHOLDER'));
}
