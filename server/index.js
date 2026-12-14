import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { config, ROOT } from './config.js';
import { ask, firstJson } from './claude.js';
import { createBoard, DUMMY_INBOX } from './board.js';
import * as gmail from './gmail.js';
import { createResearcher } from './research.js';
import { buildAgents, ACTIONS, mockReply, mockScript } from './agents.js';
import { AgentSession } from './session.js';

const WEB = path.join(ROOT, 'web');
const HOST = config.hostName;
const AGENTS = buildAgents(HOST);
const board = createBoard(path.join(ROOT, 'data', 'board.json'));
const researcher = createResearcher({ board, topic: config.researchTopic, everyHours: config.researchEveryHours, mock: config.mock });
const USE_SESSIONS = !config.mock && !config.apiKey;

// ---- Real inbox (optional): your Gmail connector in Claude. Reads mail, saves drafts, never sends. ----
const GMAIL = !config.mock && !config.apiKey && config.gmail !== 'off';
let gmailOn = false;

let syncing = null;
function syncInbox() {
  if (!GMAIL) return Promise.resolve();
  syncing ||= gmail.fetchInbox({ max: config.mailMaxEmails }).then((msgs) => {
    if (!msgs) {
      if (gmailOn || board.data.inboxSource === 'real') console.log('[gmail] connector not found any more: back to the demo inbox');
      gmailOn = false;
      if (board.data.inboxSource === 'real') board.update((d) => { d.inbox = DUMMY_INBOX; d.inboxSource = 'demo'; d.inboxAt = null; });
      return;
    }
    if (!gmailOn) console.log(`[gmail] connected: ${msgs.length} recent email(s). Read + drafts only, never sends.`);
    gmailOn = true;
    board.update((d) => {
      const old = d.inboxSource === 'real' ? new Map(d.inbox.map((m) => [m.id, m])) : new Map();
      d.inbox = msgs.map((m) => ({ ...m, urgent: false, status: old.get(m.id)?.status || 'new' }));
      d.inboxSource = 'real'; d.inboxAt = new Date().toISOString();
    });
  }).catch((e) => console.error('[gmail] inbox check failed:', e.message.split('\n')[0])).finally(() => { syncing = null; });
  return syncing;
}
if (!GMAIL && board.data.inboxSource === 'real') board.update((d) => { d.inbox = DUMMY_INBOX; d.inboxSource = 'demo'; d.inboxAt = null; });

const setMailStatus = (id, status) => board.update((d) => { const m = d.inbox.find((x) => x.id === id); if (m) m.status = status; });

// The agent only says "I'll draft it" on the call; the actual reply is written here, after, and saved to Drafts.
async function writeDraft(m, args) {
  if (!m) return console.warn('[gmail] draft: no email matched', JSON.stringify(args));
  setMailStatus(m.id, 'writing reply');
  try {
    const wants = [].concat(args.points || args.note || args.gist || args.message || 'reply politely').join('; ');
    const body = await ask({
      system: `You write email replies for ${HOST}. Output only the plain-text body: a greeting, the reply, and a sign-off with ${HOST}'s name. Under 120 words. Match the sender's tone. Never invent facts, prices or dates ${HOST} didn't give; leave a [placeholder] instead.`,
      user: `Email from ${m.from} <${m.fromAddr}>\nSubject: ${m.subject}\n\n${m.snippet || '(no text)'}\n\n${HOST} wants the reply to: ${wants}`,
      maxTokens: 600,
    });
    await gmail.saveDraft(m, body.trim());
    setMailStatus(m.id, 'reply saved in Gmail Drafts');
    console.log(`[gmail] reply to "${m.subject}" saved in Drafts`);
  } catch (e) {
    setMailStatus(m.id, 'draft failed');
    console.error('[gmail] draft failed:', e.message.split('\n')[0]);
  }
}

// ---- Live agents: one warm, streaming Claude session per teammate ----
const sessions = USE_SESSIONS
  ? Object.fromEntries(Object.entries(AGENTS).map(([k, a]) => [k, new AgentSession({ name: a.name, system: a.prompt, model: config.turnModel })]))
  : null;
let meetingId = null;

// New meeting (Join): fresh memory for every agent, primed in parallel so the first answer is fast.
function startMeeting(id) {
  if (!sessions || !id || id === meetingId) return;
  meetingId = id;
  syncInbox(); // fresh mail for the call (in the background)
  for (const s of Object.values(sessions)) {
    s.restart();
    s.primed = true;
    s.send(`${HOST}'s ${config.meetingTitle.toLowerCase()} is starting.\n\n${board.digest()}\n\nJust reply "ready".`)
      .catch((e) => { if (e.message !== 'session restarted') console.error(`${s.name} warm-up failed:`, e.message); });
  }
}

const who = (key) => (key === 'host' || !AGENTS[key] ? HOST : AGENTS[key].name);

// What this agent hasn't heard yet + the current board + the line addressed to them.
function turnMessage(s, key, { text, textId = -1, history = [], from = 'host' }) {
  const fresh = history.filter((h) => h.id > s.lastId && h.who !== AGENTS[key].name);
  const parts = [];
  if (fresh.length) parts.push(`Said on the call since you last spoke:\n${fresh.map((h) => `${h.who}: ${h.text}`).join('\n')}`);
  parts.push(board.digest());
  const sc = board.data.script;
  if (sc?.status === 'ready' && sc.text !== s.scriptSeen && (key === 'editor' || key === 'strategist')) {
    parts.push(`The script the Editor sent:\n${sc.text.slice(0, 900)}`); s.scriptSeen = sc.text;
  }
  parts.push(`${who(from)}, to you: ${text}`);
  s.lastId = Math.max(s.lastId, textId, ...history.map((h) => h.id));
  return parts.join('\n\n');
}

// ---- Commands: agents' hidden [[ACTION]] tags update the board ----
const ACTION_LOG = path.join(ROOT, 'data', 'actions.log');
const match = (a, b) => a && b && (a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase()));
let taskId = Date.now();

function applyAction(agent, a, said) {
  if (!a || !ACTIONS[agent]?.includes(a.type)) { console.warn(`[ACTION rejected] ${agent}:`, JSON.stringify(a)); return null; }
  const args = a.args || {};
  const mail = () => board.data.inbox.find((m) => match(m.from, args.to) || match(m.subject, args.subject) || match(m.from, args.from));
  const task = (owner, title, extra = {}) => board.data.tasks.push({ id: ++taskId, owner, title, status: 'open', at: new Date().toISOString(), ...extra });
  let draftFor;
  board.update(() => {
    switch (`${agent}.${a.type}`) {
      case 'email.draft_reply':
      case 'email.send_reply': {
        const m = mail();
        if (gmailOn) { draftFor = m || null; if (a.type === 'send_reply') console.log('[gmail] sending is off: saving a draft instead'); break; }
        if (a.type === 'send_reply') { if (m) { m.status = 'replied'; m.unread = false; } break; }
        if (m) { m.status = 'reply drafted'; m.unread = false; }
        task('email', `Reply to ${args.to || m?.from || 'email'} drafted, waiting for ${HOST}'s review`); break;
      }
      case 'email.flag': { const m = mail(); if (m) m.status = `flagged${args.note ? `: ${args.note}` : ''}`; break; }
      case 'email.archive': { const m = mail(); if (m) { m.status = 'archived'; m.unread = false; } break; }
      case 'email.schedule_followup': task('email', `Follow up: ${args.to || args.subject || 'email'}`, { due: args.when || args.due }); break;
      case 'researcher.research_topic': task('researcher', `Research: ${args.topic || args.question || 'topic'}`); break;
      case 'researcher.fact_check': task('researcher', `Fact-check: ${args.topic || args.claim || 'story'}`); break;
      case 'editor.write_script':
      case 'editor.revise_script': board.data.script = { topic: args.topic || board.data.chosen?.title, status: 'writing', text: board.data.script?.text || '', at: new Date().toISOString() }; break;
      case 'strategist.add_task': task(args.owner || 'host', args.title || args.task || 'task', { due: args.due, priority: args.priority }); break;
      case 'strategist.set_priority': task(args.owner || 'host', args.title || args.task || 'priority', { priority: args.priority || 'high' }); break;
    }
  });
  if (draftFor !== undefined) writeDraft(draftFor && { ...draftFor }, args);
  const entry = { at: new Date().toISOString(), meeting: meetingId, agent, type: a.type, args, said };
  fs.appendFile(ACTION_LOG, JSON.stringify(entry) + '\n', () => {});
  console.log(`[ACTION] ${agent}.${a.type} ${JSON.stringify(args)}`);
  return entry;
}

// Speech passes through; everything from "[[" on is held back, so tags are never spoken.
function tagFilter(emit) {
  let all = '', sent = 0, holding = false, hidden = '';
  const parse = (kind) => [...hidden.matchAll(new RegExp(`\\[\\[${kind}\\s*(\\{[\\s\\S]*?\\})\\s*\\]\\]`, 'g'))]
    .map((m) => { try { return JSON.parse(m[1]); } catch { console.warn(`[${kind} bad json]`, m[1]); return null; } }).filter(Boolean);
  return {
    push(d) {
      if (holding) { hidden += d; return; }
      all += d;
      const i = all.indexOf('[[');
      if (i >= 0) { emit(all.slice(sent, i)); hidden = all.slice(i); all = all.slice(0, i); sent = i; holding = true; return; }
      const safe = all.endsWith('[') ? all.length - 1 : all.length; // a lone "[" may start a tag
      emit(all.slice(sent, safe)); sent = safe;
    },
    end() {
      if (!holding && sent < all.length) emit(all.slice(sent));
      return { spoken: all.trim(), actions: parse('ACTION'), asks: parse('ASK') };
    },
  };
}

// ---- Turn rules that need no model ----
const NUM = { one: 1, first: 1, '1': 1, two: 2, second: 2, '2': 2, three: 3, third: 3, '3': 3 };
const detectPick = (t) => {
  const m = t.toLowerCase().match(/(?:go with|pick|choose|take|let'?s do|let'?s go with|number|option|topic|do)\s+(?:the\s+)?(one|two|three|first|second|third|1|2|3)\b/);
  return m ? NUM[m[1]] : null;
};
const MAX_HANDOFFS = 2; // agent-to-agent questions in a row, so they never loop

// Streams NDJSON: {agent}, then {delta} chunks, then {done, actions, handoff?, job?}.
async function handleTurn(body, out) {
  const { text = '', textId, history = [], meeting, from = 'host', depth = 0 } = body;
  const agent = AGENTS[body.agent] ? body.agent : 'strategist';
  const b = board.data;

  if (from === 'host') {
    const pick = b.topics.length ? detectPick(text) : null;
    if (pick && b.topics[pick - 1]) {
      const topic = b.topics[pick - 1];
      board.update((d) => { d.chosen = topic; });
      const said = `Nice, ${topic.title} it is. I'll work on the script today and ping you when it's done.`;
      out({ agent: 'editor' }); out({ delta: said });
      const action = applyAction('editor', { type: 'write_script', args: { topic: topic.title } }, said);
      return out({ done: true, actions: [action], job: { topic: topic.title } });
    }
    if (b.script?.status === 'ready' && /(shorter|longer|rewrite|change|punchier|revise|redo)/i.test(text) && /(editor|script|make it|it )/i.test(text)) {
      const said = "Sure, I'll rework it and send you the new version later.";
      out({ agent: 'editor' }); out({ delta: said });
      const action = applyAction('editor', { type: 'revise_script', args: { topic: b.script.topic, instruction: text } }, said);
      return out({ done: true, actions: [action], job: { topic: b.script.topic, instruction: text, previous: b.script.text } });
    }
  }

  out({ agent });
  const f = tagFilter((d) => d && out({ delta: d }));
  try {
    if (config.mock) f.push(mockReply(agent, b));
    else if (sessions) {
      startMeeting(meeting);
      const s = sessions[agent];
      await s.send(turnMessage(s, agent, { text, textId, history, from }), (d) => f.push(d));
    } else {
      const transcript = history.slice(-12).map((h) => `${h.who}: ${h.text}`).join('\n');
      f.push(await ask({ model: config.turnModel, system: AGENTS[agent].prompt, maxTokens: 250,
        user: `${board.digest()}\n\nCall so far:\n${transcript}\n\n${who(from)}, to you: ${text}` }));
    }
  } catch (e) {
    console.error('turn failed:', e.message);
    f.push(' Sorry, lost you for a second. Say that again?');
  }
  const { spoken, actions, asks } = f.end();
  const done = { done: true, actions: actions.map((a) => applyAction(agent, a, spoken)).filter(Boolean) };
  const h = asks.find((x) => AGENTS[x.to] && x.to !== agent && x.question);
  if (h && depth < MAX_HANDOFFS) { done.handoff = { to: h.to, question: h.question }; console.log(`[ASK] ${agent} -> ${h.to}: ${h.question}`); }
  out(done);
}

// Editor's background job: a short script, written after the call is asked for it.
async function handleScript({ topic, instruction = '', previous = '' }) {
  let script;
  if (config.mock) { await new Promise((r) => setTimeout(r, 3000)); script = mockScript(topic); }
  else {
    const user = `Topic: ${topic}\n${previous ? `Current script:\n${previous}\n\nChange requested: ${instruction}\n` : ''}Write a very short video script (about 20-30 seconds spoken, under 80 words) for a creator talking about it. Format: HOOK, one or two BEATs, CTA. Conversational, punchy.
Return ONLY JSON: {"script":"the full script text"}`;
    const out = await ask({ system: `You write short-form video scripts for ${HOST}.`, user });
    script = firstJson(out, '{', '}')?.script || out;
  }
  board.update((d) => { d.script = { topic, status: 'ready', text: script, at: new Date().toISOString() }; });
  return { script };
}

// ---- HTTP ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const readBody = (req) => new Promise((res) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch { res({}); } }); });
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/api/config') return send(res, 200, { hostName: HOST, meetingTitle: config.meetingTitle, speechLang: config.speechLang, mock: config.mock, agents: Object.fromEntries(Object.entries(AGENTS).map(([k, a]) => [k, a.name])) });
    if (url === '/api/prefetch') return send(res, 200, { topics: await researcher.topics(), researchedAt: board.data.topicsAt, mock: config.mock, mail: board.data.inboxSource === 'real' ? 'connected' : 'demo' });
    if (url === '/api/board') return send(res, 200, board.data);
    if (url === '/api/research' && req.method === 'POST') return send(res, 200, { topics: await researcher.refresh(true) });
    if (url === '/api/join' && req.method === 'POST') { startMeeting((await readBody(req)).meeting); return send(res, 200, { ok: true }); }
    if (url === '/api/turn' && req.method === 'POST') {
      const body = await readBody(req);
      res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
      await handleTurn(body, (o) => res.write(JSON.stringify(o) + '\n'));
      return res.end();
    }
    if (url === '/api/script' && req.method === 'POST') return send(res, 200, await handleScript(await readBody(req)));
    const file = path.join(WEB, url === '/' ? 'index.html' : url);
    if (!file.startsWith(WEB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: e.message }); else res.end();
  }
}).listen(config.port, () => {
  const mode = config.mock ? 'demo mode, no Claude calls' : config.apiKey ? 'live via API key' : `live via your Claude Code login (${config.turnModel}, low effort)`;
  console.log(`\n  ${config.meetingTitle} is ready: http://localhost:${config.port}   [${mode}]\n`);
  researcher.start(); // daily research runs in the background
  if (GMAIL) {
    console.log('  [gmail] looking for a Gmail connector in your Claude account…');
    syncInbox();
    setInterval(syncInbox, config.mailCheckMinutes * 60e3).unref();
  }
});

const shutdown = () => { if (sessions) Object.values(sessions).forEach((s) => s.kill()); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
