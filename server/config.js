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

export const config = {
  hostName: env.HOST_NAME || file.hostName || 'Host',
  meetingTitle: file.meetingTitle || 'Morning standup',
  speechLang: env.SPEECH_LANG || file.speechLang || 'en-US',
  showHostCaptions: file.showHostCaptions !== false,
  vocabulary: Array.isArray(file.vocabulary) ? file.vocabulary : [], // words captions should always spell right     // false = don't show your own words on screen
  researchTopic: file.researchTopic || 'AI',
  researchEveryHours: Number(env.RESEARCH_EVERY_HOURS || file.researchEveryHours || 24),
  turnModel: env.TURN_MODEL || file.turnModel || 'sonnet',
  workModel: env.WORK_MODEL || file.workModel || 'sonnet',
  port: Number(env.PORT || file.port || 3000),
  apiKey: env.ANTHROPIC_API_KEY || '',
  gmail: file.gmail || 'auto',                            // 'auto' = use your Claude Gmail connector if connected, 'off' = demo inbox
  mailCheckMinutes: Number(file.mailCheckMinutes || 15),
  mailMaxEmails: Number(file.mailMaxEmails || 8),
  mock: env.MOCK === '1' || process.argv.includes('--demo'),
};
