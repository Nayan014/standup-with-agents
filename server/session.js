// One long-lived `claude` process per agent. Turns are written to stdin as
// stream-json and replies stream back token by token, so there is no process
// startup per turn and each agent remembers the call.
import { spawn } from 'node:child_process';
import os from 'node:os';

const TURN_TIMEOUT_MS = 30000;

export class AgentSession {
  constructor({ name, system, model }) {
    this.name = name;
    this.system = system;
    this.model = model;
    this.proc = null;
    this.current = null;      // turn in flight
    this.queue = Promise.resolve();
    this.reset();
  }

  // Per-meeting memory used by the server to send only what's new.
  reset() { this.lastId = -1; this.scriptSeen = ''; this.primed = false; }

  start() {
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
      '--include-partial-messages', '--model', this.model, '--effort', 'low', '--system-prompt', this.system,
      '--tools', '', '--strict-mcp-config', '--disable-slash-commands', '--setting-sources', '', '--no-session-persistence'];
    const p = spawn('claude', args, { cwd: os.tmpdir() });
    this.proc = p;
    let buf = '';
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (line.trim()) { try { this.onEvent(JSON.parse(line), p); } catch {} }
      }
    });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      if (this.proc === p) this.proc = null;
      // only fail the turn that was running on THIS process (not one on a newer process)
      if (this.current?.proc === p) this.finish(new Error(err.trim().split('\n').pop() || `${this.name} exited ${code}`));
    });
    p.on('error', (e) => this.current?.proc === p && this.finish(e));
  }

  restart() { this.kill(); this.reset(); this.start(); }
  kill() {
    if (this.current) this.finish(new Error('session restarted'));
    if (this.proc) { const p = this.proc; this.proc = null; p.kill(); }
  }

  onEvent(j, p) {
    const c = this.current;
    if (!c || c.proc !== p) return; // ignore output from an old, killed process
    const ev = j.event;
    if (j.type === 'stream_event' && ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
      c.text += ev.delta.text;
      c.onDelta(ev.delta.text);
    } else if (j.type === 'stream_event' && ev?.type === 'message_stop') {
      c.resolveText(c.text);            // reply complete: caller can move on now
    } else if (j.type === 'result') {
      if (j.is_error) this.finish(new Error(String(j.result || j.subtype)));
      else this.finish();               // session idle: next turn may be written
    }
  }

  finish(err) {
    const c = this.current;
    if (!c) return;
    clearTimeout(c.timer);
    this.current = null;
    if (err) c.rejectText(err); else c.resolveText(c.text);
    c.done();
  }

  // Send one user message; onDelta gets text chunks. Resolves with the full reply.
  send(text, onDelta = () => {}) {
    let resolveText, rejectText;
    const textP = new Promise((a, b) => { resolveText = a; rejectText = b; });
    this.queue = this.queue.then(() => new Promise((done) => {
      if (!this.proc) this.start();
      this.current = { text: '', onDelta, resolveText, rejectText, done, proc: this.proc };
      this.current.timer = setTimeout(() => { this.finish(new Error('timeout')); this.kill(); }, TURN_TIMEOUT_MS);
      this.proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: text } }) + '\n');
    }));
    return textP;
  }
}
