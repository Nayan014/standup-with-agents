// Settings: config.json, overridable by environment variables (or a .env file).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}

let file = {};
try { file = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw new Error(`config.json is not valid JSON: ${e.message}`); }

const env = process.env;

// IMAP servers for common providers, guessed from your address. Set MAIL_IMAP_HOST for any other.
const IMAP_HOSTS = {
  'gmail.com': 'imap.gmail.com', 'googlemail.com': 'imap.gmail.com',
  'yahoo.com': 'imap.mail.yahoo.com', 'ymail.com': 'imap.mail.yahoo.com',
  'icloud.com': 'imap.mail.me.com', 'me.com': 'imap.mail.me.com', 'mac.com': 'imap.mail.me.com',
  'zoho.com': 'imap.zoho.com', 'zohomail.com': 'imap.zoho.com',
  'fastmail.com': 'imap.fastmail.com', 'aol.com': 'imap.aol.com', 'gmx.com': 'imap.gmx.com',
};
const mailUser = env.MAIL_USER || '';
const mail = mailUser && env.MAIL_APP_PASSWORD ? {
  user: mailUser,
  pass: env.MAIL_APP_PASSWORD.replace(/\s+/g, ''), // Google shows app passwords with spaces
  host: env.MAIL_IMAP_HOST || IMAP_HOSTS[mailUser.split('@')[1]?.toLowerCase()] || null,
  port: Number(env.MAIL_IMAP_PORT || 993),
} : null;
export const config = {
  hostName: env.HOST_NAME || file.hostName || 'Host',
  meetingTitle: file.meetingTitle || 'Morning standup',
  speechLang: env.SPEECH_LANG || file.speechLang || 'en-US',
  researchTopic: file.researchTopic || 'AI',
  researchEveryHours: Number(env.RESEARCH_EVERY_HOURS || file.researchEveryHours || 24),
  turnModel: env.TURN_MODEL || file.turnModel || 'sonnet',
  workModel: env.WORK_MODEL || file.workModel || 'sonnet',
  port: Number(env.PORT || file.port || 3000),
  apiKey: env.ANTHROPIC_API_KEY || '',
  mail,                                                   // null = demo inbox
  mailCheckMinutes: Number(file.mailCheckMinutes || 5),
  mailMaxEmails: Number(file.mailMaxEmails || 8),
  mock: env.MOCK === '1',
};
