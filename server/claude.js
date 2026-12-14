// One-shot Claude calls for background work (research, scripts).
// Uses your local Claude Code login; uses the API instead if ANTHROPIC_API_KEY is set.
import { spawn } from 'node:child_process';
import os from 'node:os';
import { config } from './config.js';

const API_MODEL = { sonnet: 'claude-sonnet-5-5', haiku: 'claude-haiku-5-5', opus: 'claude-opus-5-5' };

function viaCli({ model, system, user, webSearch }) {
  return new Promise((resolve, reject) => {
    const args = ['-p', '--model', model, '--system-prompt', system, '--no-session-persistence',
      '--strict-mcp-config', '--disable-slash-commands', '--setting-sources', '',
      '--tools', webSearch ? 'WebSearch' : '', ...(webSearch ? ['--allowedTools', 'WebSearch'] : [])];
    const p = spawn('claude', args, { cwd: os.tmpdir() });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => reject(e.code === 'ENOENT' ? new Error('`claude` not found: install Claude Code and sign in') : e));
    p.on('close', (c) => (c === 0 ? resolve(out.trim()) : reject(new Error(err.trim() || out.trim() || `claude exited ${c}`))));
    p.stdin.end(user);
  });
}

async function viaApi({ model, system, user, webSearch, maxTokens }) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: API_MODEL[model] || model, system, max_tokens: maxTokens, messages: [{ role: 'user', content: user }],
      ...(webSearch ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }] } : {}),
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
  return j.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
}

export function ask({ model = config.workModel, system, user, webSearch = false, maxTokens = 1200 }) {
  return config.apiKey ? viaApi({ model, system, user, webSearch, maxTokens }) : viaCli({ model, system, user, webSearch });
}

export function firstJson(s, open, close) {
  const a = s.indexOf(open), b = s.lastIndexOf(close);
  if (a < 0 || b < a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
