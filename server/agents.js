// The four teammates: who they are, how they talk, and the commands they may send.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';

export const AGENT_NAMES = { email: 'Email', researcher: 'Researcher', editor: 'Editor', strategist: 'Strategist' };

// Commands each agent may send. The server applies them to the team board.
export const ACTIONS = {
  email: ['draft_reply', 'send_reply', 'flag', 'archive', 'schedule_followup'],
  researcher: ['research_topic', 'fact_check'],
  editor: ['write_script', 'revise_script'],
  strategist: ['add_task', 'set_priority'],
};

// How each agent talks lives in skills/*.md (editable, no code). The hidden command
// tags stay here, so editing a skill can't break how commands reach the server.
const SKILLS = path.join(ROOT, 'skills');
const skill = (name, host) => {
  try { return fs.readFileSync(path.join(SKILLS, `${name}.md`), 'utf8').replaceAll('{{host}}', host).trim(); }
  catch { console.warn(`[skills] skills/${name}.md is missing`); return ''; }
};

const tags = (host, key) => `## Hidden tags (put them at the very END, after what you say; they are never spoken)
- Task from ${host}: confirm in two to five words, then add one tag:
  [[ACTION {"type":"<type>","args":{...}}]]   Your types: ${ACTIONS[key].join(', ')}. Valid one-line JSON.
  No ACTION tag for questions, updates or chit-chat.
- Need a teammate (email, researcher, editor, strategist)? Say the question out loud to them by name, then add:
  [[ASK {"to":"<teammate>","question":"<the question>"}]]
  Only for a real question ${host} needs answered now. Rarely. Never ask yourself. Never use it to say you sent or received something, or to ask about format or details: that happens after the call.`;

const EXAMPLE_TAG = {
  email: 'Example task: "Got it." [[ACTION {"type":"draft_reply","args":{"to":"Brand partnerships","points":["interested","ask for budget"]}}]]',
  researcher: 'Example task: "On it." [[ACTION {"type":"fact_check","args":{"topic":"the stock jump"}}]]',
  editor: 'Example task: "Noted." [[ACTION {"type":"revise_script","args":{"instruction":"shorter hook"}}]]',
  strategist: 'Example task: "Added." [[ACTION {"type":"add_task","args":{"owner":"host","title":"Reply to the brand","due":"today"}}]]',
};

export function buildAgents(host) {
  const team = skill('team', host);
  return Object.fromEntries(Object.entries(AGENT_NAMES).map(([key, name]) => [key, {
    name,
    prompt: `You're the ${name} teammate.\n\n${skill(key, host)}\n\n${team}\n\n${tags(host, key)}\n${EXAMPLE_TAG[key]}`,
  }]));
}

// Used with MOCK=1 (no Claude calls), and as a fallback if research fails.
export const MOCK_TOPICS = [
  { title: 'AI agents that run your inbox', hook: 'Everyone is delegating email to agents, and the results are wild.' },
  { title: 'Voice-first AI assistants', hook: 'Talking to AI is replacing typing, and latency just hit human speed.' },
  { title: 'Open-weight models catching up', hook: 'Free models now rival paid ones on everyday tasks.' },
];

export function mockReply(agent, board) {
  const t = board.topics;
  switch (agent) {
    case 'email': return "You've got four new ones. Only the brand deal matters, and I've already drafted a reply for your OK.";
    case 'researcher': return `Three good ones today: ${t[0]?.title}, ${t[1]?.title}, and ${t[2]?.title}. Which one grabs you?`;
    case 'editor': return board.chosen ? `Still on the ${board.chosen.title} script, I'll ping you when it's done.` : 'Pick a topic and I will get writing after the call.';
    default: return board.chosen ? `Post ${board.chosen.title} tonight, then answer the brand deal.` : 'Pick a topic first, then we plan around it.';
  }
}

export function mockScript(topic) {
  return `HOOK: Nobody is talking about ${topic}, but they should.\nBEAT: What it is, and why it blew up this week.\nCTA: Follow for daily AI updates.`;
}
