// The Researcher's daily job: finds trending topics once every N hours, in the
// background, so the meeting never waits on a web search.
import { ask, firstJson } from './claude.js';
import { MOCK_TOPICS } from './agents.js';

export function createResearcher({ board, topic, everyHours, mock }) {
  let running = null;
  const stale = () => !board.data.topicsAt || Date.now() - Date.parse(board.data.topicsAt) > everyHours * 3600e3;

  async function search() {
    if (mock) return MOCK_TOPICS;
    const user = `Today is ${new Date().toDateString()}. Search the web for the 3 hottest trending ${topic} topics right now that would make great short-form videos.
Return ONLY a JSON array of 3 objects: [{"title":"short title","hook":"one punchy sentence"}]`;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const text = await ask({ system: 'You are a research agent. Use web search, then answer with JSON only.', user, webSearch: true });
        const arr = firstJson(text, '[', ']');
        if (Array.isArray(arr) && arr.length && arr.every((t) => t?.title)) return arr.slice(0, 3);
        throw new Error('reply was not a topic list');
      } catch (e) {
        console.error(`[research] attempt ${attempt} failed: ${e.message}`);
      }
    }
    return null;
  }

  function refresh(force = false) {
    if (running) return running;
    if (!force && !stale()) return Promise.resolve(board.data.topics);
    console.log(`[research] looking for trending ${topic} topics…`);
    running = (async () => {
      const topics = await search();
      if (!topics) {
        if (!board.data.topics.length) board.update((d) => { d.topics = MOCK_TOPICS; });
        console.error('[research] failed; keeping previous topics (or demo topics if none). Will retry next hour.');
        return board.data.topics;
      }
      // New day of topics: yesterday's pick and script no longer apply.
      board.update((d) => { d.topics = topics; d.topicsAt = new Date().toISOString(); d.chosen = null; d.script = null; });
      console.log(`[research] done: ${topics.map((t) => t.title).join(' | ')}`);
      return topics;
    })().finally(() => { running = null; });
    return running;
  }

  return {
    refresh,
    // Topics for the meeting: cached ones right away; waits only if there are none yet.
    async topics() {
      if (board.data.topics.length) { if (stale()) refresh(); return board.data.topics; }
      return refresh();
    },
    start() {
      refresh();
      setInterval(() => refresh(), 3600e3).unref(); // hourly check; only runs when stale
    },
  };
}
