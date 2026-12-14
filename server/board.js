// The team board: shared state every agent reads before it speaks and updates
// through its commands. Saved to data/board.json, so tomorrow remembers today.
import fs from 'node:fs';
import path from 'node:path';

// Dummy inbox: the Email agent works on this until you connect a real one.
export const DUMMY_INBOX = [
  { id: 1, from: 'Brand partnerships', subject: 'Collab proposal: AI tools campaign', urgent: true, unread: true, status: 'reply drafted, waiting for your OK' },
  { id: 2, from: 'Editor Priya', subject: 'Thumbnails for last week are ready', urgent: false, unread: true, status: 'new' },
  { id: 3, from: 'Newsletter', subject: 'The Daily AI digest', urgent: false, unread: true, status: 'new' },
  { id: 4, from: 'Accountant', subject: 'Invoice question', urgent: false, unread: false, status: 'new' },
];

const empty = () => ({
  topics: [],        // [{ title, hook }] from the Researcher's daily run
  topicsAt: null,    // when they were researched (ISO time)
  chosen: null,      // topic picked for today's video
  script: null,      // { topic, status: 'writing' | 'ready', text, at }
  tasks: [],         // [{ id, owner, title, due, priority, status, at }]
  inbox: DUMMY_INBOX,
  inboxSource: 'demo', // 'demo' or 'real' (your connected mailbox)
  inboxAt: null,
});

const ago = (iso) => {
  if (!iso) return 'never';
  const h = (Date.now() - Date.parse(iso)) / 3600e3;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min ago` : `${Math.round(h)} h ago`;
};

export function createBoard(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let data;
  try { data = { ...empty(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { data = empty(); }
  const save = () => fs.writeFileSync(file, JSON.stringify(data, null, 2));
  save();

  return {
    get data() { return data; },
    update(fn) { fn(data); save(); },
    reset() { data = empty(); save(); },

    // Compact text every agent sees each turn.
    digest() {
      const d = data;
      const topics = d.topics.length ? d.topics.map((t, i) => `  ${i + 1}. ${t.title} - ${t.hook}`).join('\n') : '  (not researched yet)';
      const real = d.inboxSource === 'real';
      const inbox = d.inbox.length ? d.inbox.map((m) => `  - ${m.urgent ? '[urgent] ' : ''}${m.unread ? '[unread] ' : ''}${m.from}: ${m.subject}${m.status !== 'new' ? ` (${m.status})` : ''}${real && m.snippet ? `\n      "${m.snippet.slice(0, 160)}"` : ''}`).join('\n') : '  (nothing new in the last few days)';
      const inboxTitle = real ? `Inbox (${d.inboxAt ? `checked ${ago(d.inboxAt)}` : 'connected'}; from Gmail; replies are saved to Gmail Drafts for the host to send, never sent by you):` : 'Inbox:';
      const open = d.tasks.filter((t) => t.status !== 'done').slice(-8);
      const tasks = open.length ? open.map((t) => `  - ${t.owner}: ${t.title}${t.due ? ` (due ${t.due})` : ''}${t.priority ? ` [${t.priority}]` : ''}`).join('\n') : '  (none)';
      const script = !d.script ? 'not started' : d.script.status === 'ready' ? `ready, sent to the host (${d.script.topic})` : `being written (${d.script.topic})`;
      return `TEAM BOARD
Trending topics (researched ${ago(d.topicsAt)}):
${topics}
Chosen topic for today: ${d.chosen?.title || 'not picked yet'}
Script: ${script}
${inboxTitle}
${inbox}
Open tasks:
${tasks}`;
    },
  };
}
