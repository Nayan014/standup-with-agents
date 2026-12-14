// Real inbox for the Email agent, over IMAP with an app password. No dependencies.
// It can only READ recent mail (without marking it read) and SAVE replies to your
// Drafts folder. It never sends, deletes or moves anything.
import tls from 'node:tls';

const TIMEOUT_MS = 20000;

// ---------- a tiny IMAP client: one command at a time ----------
class Imap {
  constructor({ host, port }) { this.host = host; this.port = port; this.n = 0; this.buf = Buffer.alloc(0); this.parts = []; this.need = 0; }

  connect() {
    return new Promise((resolve, reject) => {
      this.pending = { untagged: [], res: resolve, rej: reject, greeting: true };
      this.sock = tls.connect({ host: this.host, port: this.port, servername: this.host });
      this.sock.setTimeout(TIMEOUT_MS, () => this.sock.destroy(new Error(`no answer from ${this.host} (timed out)`)));
      this.sock.on('data', (d) => { this.buf = Buffer.concat([this.buf, d]); this.pump(); });
      this.sock.on('error', (e) => this.fail(e));
      this.sock.on('close', () => this.fail(new Error('connection closed')));
    });
  }

  fail(e) { const p = this.pending; this.pending = null; p?.rej(e); }

  // Split the stream into responses. A line ending in {n} is followed by n raw bytes.
  pump() {
    for (;;) {
      if (this.need) {
        if (this.buf.length < this.need) return;
        this.parts[this.parts.length - 1].lit = this.buf.subarray(0, this.need);
        this.buf = this.buf.subarray(this.need); this.need = 0;
      }
      const i = this.buf.indexOf('\r\n');
      if (i < 0) return;
      const text = this.buf.subarray(0, i).toString('utf8'); this.buf = this.buf.subarray(i + 2);
      this.parts.push({ text, lit: null });
      const m = text.match(/\{(\d+)\}$/);
      if (m) { this.need = Number(m[1]); if (this.need) continue; }
      const resp = this.parts; this.parts = [];
      this.handle(resp);
    }
  }

  handle(resp) {
    const p = this.pending, first = resp[0].text;
    if (!p) return;
    if (p.greeting) { this.pending = null; return first.startsWith('* OK') || first.startsWith('* PREAUTH') ? p.res() : p.rej(new Error(first)); }
    if (first.startsWith('+')) { if (p.literal) { this.sock.write(p.literal); this.sock.write('\r\n'); p.literal = null; } return; }
    if (first.startsWith(`${p.tag} `)) {
      this.pending = null;
      return / OK/i.test(first.slice(p.tag.length)) ? p.res(p.untagged) : p.rej(new Error(first.slice(p.tag.length + 1)));
    }
    p.untagged.push(resp);
  }

  // literal: raw bytes to send after the server says "+" (the command must end in {length}).
  cmd(command, literal = null) {
    return new Promise((res, rej) => {
      const tag = `A${++this.n}`;
      this.pending = { tag, untagged: [], res, rej, literal };
      this.sock.write(`${tag} ${command}\r\n`);
    });
  }

  close() { try { this.sock.end(`A${++this.n} LOGOUT\r\n`); } catch {} }
}

const q = (s) => `"${String(s).replace(/[\\"]/g, '\\$&')}"`;

async function withImap(s, fn) {
  const imap = new Imap(s);
  await imap.connect();
  try {
    await imap.cmd(`LOGIN ${q(s.user)} ${q(s.pass)}`).catch((e) => {
      throw new Error(`login failed for ${s.user} (${e.message}). Use an app password, not your normal password.`);
    });
    return await fn(imap);
  } finally { imap.close(); }
}

// ---------- decoding mail ----------
const decodeText = (buf, charset = 'utf-8') => {
  try { return new TextDecoder(charset.toLowerCase()).decode(buf); } catch { return buf.toString('utf8'); }
};
const qp = (s) => Buffer.from(s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');

// "=?UTF-8?B?...?=" words in headers
const decodeWords = (s) => s.replace(/\?=\s+=\?/g, '?==?').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, cs, enc, t) =>
  decodeText(enc.toUpperCase() === 'B' ? Buffer.from(t, 'base64') : qp(t.replace(/_/g, ' ')), cs));

function parseHeaders(text) {
  const h = {};
  for (const line of text.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) h[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return h;
}
const param = (header = '', name) => header.match(new RegExp(`${name}\\s*=\\s*"?([^";]+)"?`, 'i'))?.[1];

function decodeBody(raw, h) {
  const cte = (h['content-transfer-encoding'] || '').toLowerCase();
  const bytes = cte === 'base64' ? Buffer.from(raw.replace(/[^A-Za-z0-9+/=]/g, ''), 'base64') : cte === 'quoted-printable' ? qp(raw) : Buffer.from(raw, 'latin1');
  let text = decodeText(bytes, param(h['content-type'], 'charset') || 'utf-8');
  if (/text\/html/i.test(h['content-type'] || '')) text = text.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return text;
}

// Best plain-text guess from a (possibly cut-off) MIME body.
function bodyText(raw, h) {
  const type = h['content-type'] || 'text/plain';
  if (!/multipart\//i.test(type)) return decodeBody(raw, h);
  const boundary = param(type, 'boundary');
  if (!boundary) return '';
  let html = '';
  for (const part of raw.split(`--${boundary}`).slice(1)) {
    const cut = part.search(/\r?\n\r?\n/);
    if (cut < 0) continue;
    const ph = parseHeaders(part.slice(0, cut)), body = part.slice(cut).replace(/^\s+/, '');
    const pt = ph['content-type'] || 'text/plain';
    if (/multipart\//i.test(pt)) { const t = bodyText(body, ph); if (t.trim()) return t; }
    else if (/text\/plain/i.test(pt)) return decodeBody(body, ph);
    else if (/text\/html/i.test(pt) && !html) html = decodeBody(body, ph);
  }
  return html;
}

function snippet(text) {
  const lines = [];
  for (const l of text.split(/\r?\n/)) {
    if (/^On .+wrote:$/.test(l.trim()) || /^-{2,}\s*Original Message/i.test(l)) break;
    if (!l.trim().startsWith('>')) lines.push(l);
  }
  return lines.join(' ').replace(/\s+/g, ' ').trim().slice(0, 400);
}

function parseFrom(v = '') {
  const s = decodeWords(v);
  const addr = s.match(/<([^>]+)>/)?.[1] || s.match(/[^\s<>"]+@[^\s<>"]+/)?.[0] || '';
  const name = s.replace(/<[^>]*>/, '').replace(/"/g, '').trim() || addr;
  return { name, addr };
}

const imapDate = (d) => `${d.getUTCDate()}-${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]}-${d.getUTCFullYear()}`;

// ---------- what the Email agent uses ----------

// Most recent messages from the last few days, newest first. Opens INBOX read-only
// (EXAMINE + BODY.PEEK), so nothing gets marked as read.
export function fetchInbox(s, { days = 3, max = 8 } = {}) {
  return withImap(s, async (imap) => {
    await imap.cmd('EXAMINE INBOX');
    const since = imapDate(new Date(Date.now() - days * 864e5));
    const found = await imap.cmd(`UID SEARCH SINCE ${since}`);
    const uids = found.map((r) => r[0].text).filter((t) => t.startsWith('* SEARCH')).flatMap((t) => t.slice(8).trim().split(/\s+/)).filter(Boolean).map(Number).sort((a, b) => a - b).slice(-max);
    if (!uids.length) return [];
    const rows = await imap.cmd(`UID FETCH ${uids.join(',')} (UID FLAGS BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE MESSAGE-ID CONTENT-TYPE CONTENT-TRANSFER-ENCODING)] BODY.PEEK[TEXT]<0.6000>)`);
    const out = [];
    for (const r of rows) {
      const all = r.map((p) => p.text).join(' ');
      if (!/ FETCH /i.test(r[0].text)) continue;
      const uid = Number(all.match(/UID (\d+)/)?.[1]);
      const flags = all.match(/FLAGS \(([^)]*)\)/)?.[1] || '';
      let head = null, body = '';
      for (const p of r) {
        if (!p.lit) continue;
        if (/HEADER/i.test(p.text)) head = parseHeaders(p.lit.toString('latin1'));
        else if (/TEXT/i.test(p.text)) body = p.lit.toString('latin1');
      }
      if (!uid || !head) continue;
      const from = parseFrom(head.from);
      out.push({
        id: uid,
        from: from.name,
        fromAddr: from.addr,
        subject: decodeWords(head.subject || '(no subject)'),
        date: head.date ? new Date(head.date).toISOString() : null,
        unread: !/\\Seen/i.test(flags),
        snippet: snippet(bodyText(body, head)),
        messageId: head['message-id'] || '',
      });
    }
    return out.sort((a, b) => b.id - a.id);
  });
}

async function draftsFolder(imap) {
  const list = await imap.cmd('LIST "" "*"');
  const boxes = list.map((r) => r[0].text.match(/^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.+)$/i)).filter(Boolean)
    .map(([, attrs, name]) => ({ attrs, name: name.replace(/^"(.*)"$/, '$1').replace(/\\(.)/g, '$1') }));
  return (boxes.find((b) => /\\Drafts/i.test(b.attrs)) || boxes.find((b) => /^(INBOX[./])?drafts?$/i.test(b.name)) || { name: 'Drafts' }).name;
}

// Save a reply into your Drafts folder. You open your mail app, check it, and send it yourself.
export function saveDraft(s, { to, subject, body, inReplyTo }) {
  const enc = (t) => (/^[\x20-\x7e]*$/.test(t) ? t : `=?UTF-8?B?${Buffer.from(t).toString('base64')}?=`);
  const subj = /^re:/i.test(subject) ? subject : `Re: ${subject}`;
  const headers = [
    `From: ${s.user}`,
    `To: ${to}`,
    `Subject: ${enc(subj)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`] : []),
  ];
  const msg = Buffer.from(`${headers.join('\r\n')}\r\n\r\n${body.replace(/\r?\n/g, '\r\n')}\r\n`);
  return withImap(s, async (imap) => {
    const box = await draftsFolder(imap);
    await imap.cmd(`APPEND ${q(box)} (\\Draft \\Seen) {${msg.length}}`, msg);
    return box;
  });
}
