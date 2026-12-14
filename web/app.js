const $ = (s) => document.querySelector(s);
// Names come from the server's config (/api/config); these are fallbacks.
const NAMES = { email: 'Email', researcher: 'Researcher', editor: 'Editor', strategist: 'Strategist', host: 'Host' };
const cfg = { speechLang: 'en-US', meetingTitle: 'Morning standup' };
const STANDUP_ORDER = ['email', 'researcher', 'editor', 'strategist'];
const VOICE = { email: { pitch: 1.0, rate: 1.05 }, researcher: { pitch: 0.95, rate: 1.0 }, editor: { pitch: 1.05, rate: 1.05 }, strategist: { pitch: 0.9, rate: 0.98 } };
const AGENT_KEYS = Object.keys(VOICE);
const CAPTION_WORDS = 6;   // words shown at once: only what's being said right now
const NAME_WAIT_MS = 1500; // "Email..." pause: wait this long for the rest of the sentence

const meeting = crypto.randomUUID();
const state = { topics: [], chosen: null, script: '' };
const history = [];        // { id, who, text }
let nextId = 0;
let floor = null;          // agent the host is talking to right now
let joined = false, micOn = true, speaking = 0, rec = null, recRunning = false, voices = [];
let speechChain = Promise.resolve(), turnChain = Promise.resolve();
let epoch = 0;             // bumped on every interruption: queued speech from before is dropped
let turnAbort = null;      // aborts the reply that's streaming in
const heard = [];          // what agents said recently, to ignore their own voice picked up by the mic

const say = (who, text) => history.push({ id: nextId++, who, text });
const clean = (t) => t.replace(/\p{Extended_Pictographic}|️/gu, '').replace(/\s+/g, ' ');
const setStatus = (s) => ($('#status').textContent = s);
const tile = (agent) => document.querySelector(`[data-agent=${agent}]`);

// ---------- config + topics (the Researcher works once a day, before the meeting) ----------
const ago = (iso) => { if (!iso) return ''; const h = (Date.now() - Date.parse(iso)) / 3600e3; return h < 1 ? 'less than an hour ago' : `${Math.round(h)} hours ago`; };
fetch('/api/config').then((r) => r.json()).then((c) => {
  Object.assign(cfg, c); Object.assign(NAMES, c.agents, { host: c.hostName });
  document.title = c.meetingTitle;
  document.querySelectorAll('.meeting-title').forEach((el) => (el.textContent = c.meetingTitle));
  $('#hostLabel').textContent = `${c.hostName} · Host`;
  for (const k of AGENT_KEYS) tile(k).querySelector('.label').textContent = NAMES[k];
}).catch(() => {});
// Your own logo (web/brand/logo.svg or .png, kept out of git) replaces the symbol on each avatar.
(async () => {
  for (const f of ['logo.svg', 'logo.png']) {
    const r = await fetch(`/brand/${f}`, { method: 'HEAD' }).catch(() => null);
    if (!r?.ok) continue;
    document.querySelectorAll('svg.glyph').forEach((svg) => {
      const img = document.createElement('img');
      img.src = `/brand/${f}`; img.alt = ''; img.className = svg.getAttribute('class');
      svg.replaceWith(img);
    });
    return;
  }
})();

// Words captions should always get right (config.json "vocabulary", names, today's topics and inbox).
const loadVocab = () => fetch('/api/vocab').then((r) => r.json()).then(Vocab.set).catch(() => {});
loadVocab(); setInterval(loadVocab, 60e3);
fetch('/api/prefetch').then((r) => r.json()).then(({ topics, researchedAt, mock, mail }) => {
  state.topics = topics;
  $('#joinMsg').textContent = `Researcher has ${topics.length} topics${researchedAt ? ` from ${ago(researchedAt)}` : ''}${mock ? ' (demo mode)' : ''}.${mail === 'demo' ? '' : ' Inbox connected.'} Ready.`;
  $('#joinBtn').disabled = false;
}).catch(() => { $('#joinMsg').textContent = 'Server not reachable. Run: npm start'; });

// ---------- voices ----------
const BAD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|princess|hysterical|deranged|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|kathy|bruce|vicki/i;
const GOOD = /samantha|ava|zoe|evan|allison|daniel|karen|moira|tessa|serena|oliver|jamie|tom|nicky|google/i;
const score = (v) => (/premium|enhanced|neural|natural|online/i.test(v.name) ? 20 : 0) + (GOOD.test(v.name) ? 8 : 0) - (BAD.test(v.name) ? 30 : 0) + (v.localService ? 10 : -10) + (/en-US|en-GB/i.test(v.lang) ? 2 : 0); // local voices: instant and reliable
const picked = {};
function loadVoices() {
  voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)).sort((a, b) => score(b) - score(a));
  AGENT_KEYS.forEach((k, i) => (picked[k] = voices[i % Math.max(voices.length, 1)] || null));
  console.log('voices picked:', Object.fromEntries(AGENT_KEYS.map((k) => [k, picked[k]?.name])));
}
loadVoices(); speechSynthesis.onvoiceschanged = loadVoices;

// ---------- captions: one line at a time, like subtitles ----------
// Speech is cut into lines of CAPTION_WORDS words. The line being spoken is shown
// whole, current word highlighted; when it's done, the next line replaces it.
let hideTimer = null;
function showCaption(who, words, at) {
  clearTimeout(hideTimer);
  const c = $('#caption'); c.classList.add('show');
  c.querySelector('b').textContent = NAMES[who];
  at = Math.min(at, words.length - 1);
  const start = Math.floor(at / CAPTION_WORDS) * CAPTION_WORDS;
  const line = words.slice(start, start + CAPTION_WORDS);
  const p = c.querySelector('p'); p.textContent = '';
  line.forEach((w, i) => {
    if (i) p.append(' ');
    if (start + i === at) { const em = document.createElement('em'); em.textContent = w; p.append(em); } else p.append(w);
  });
}
const hideCaption = (ms = 900) => { clearTimeout(hideTimer); hideTimer = setTimeout(() => $('#caption').classList.remove('show'), ms); };

// ---------- speaking: sentences are queued as they stream in ----------
const pendingByAgent = {};
// One sentence of this agent's is done (spoken, skipped or cut off). Never below zero,
// so an interrupt can't leave a tile stuck highlighted.
const sentenceDone = (agent) => {
  pendingByAgent[agent] = Math.max(0, (pendingByAgent[agent] || 0) - 1);
  if (!pendingByAgent[agent]) tile(agent).classList.remove('speaking');
};
const live = new Set();
// Must run inside a click: unlocks Chrome's speech output for this page.
function unlockSpeech() {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u);
  loadVoices();
}
function speakSentence(agent, sentence) {
  sentence = clean(sentence).trim();
  if (!sentence) return speechChain;
  pendingByAgent[agent] = (pendingByAgent[agent] || 0) + 1;
  const myEpoch = epoch;
  speechChain = speechChain.then(() => new Promise((done) => {
    if (myEpoch !== epoch) { sentenceDone(agent); return done(); } // interrupted before it started
    speaking++;
    const echo = { text: sentence.toLowerCase(), until: Infinity }; heard.push(echo);
    tile(agent).classList.remove('thinking'); tile(agent).classList.add('speaking');
    const words = sentence.split(' ');
    let idx = 0, gotBoundary = false;
    showCaption(agent, words, 0);
    // Some voices don't report word timing: step through words on a timer instead.
    const timer = setInterval(() => { if (!gotBoundary && idx < words.length - 1) showCaption(agent, words, ++idx); }, 330 / VOICE[agent].rate);
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      clearInterval(timer); speaking--; echo.until = Date.now() + 1500;
      sentenceDone(agent);
      if (!speaking) hideCaption();
      done();
    };
    if (!('speechSynthesis' in window)) return setTimeout(finish, words.length * 330);
    // Chrome sometimes drops an utterance silently. If it hasn't started in 2.5s,
    // retry once with the default voice; if that fails too, move on so the call never stalls.
    const attempt = (voice, isRetry) => {
      const u = new SpeechSynthesisUtterance(sentence);
      live.add(u); // keep a reference: Chrome can garbage-collect utterances mid-speech
      u.voice = voice; u.lang = voice?.lang || 'en-US'; u.pitch = VOICE[agent].pitch; u.rate = VOICE[agent].rate; u.volume = 1;
      let started = false;
      u.onstart = () => { started = true; };
      u.onboundary = (e) => {
        if (e.name && e.name !== 'word') return;
        gotBoundary = true;
        idx = sentence.slice(0, e.charIndex + 1).split(' ').length - 1;
        showCaption(agent, words, idx);
      };
      const end = (e) => {
        if (!live.delete(u)) return; // already handled by the watchdog
        if (myEpoch !== epoch) return finish(); // cut off by the host
        if (e?.error && e.error !== 'interrupted' && e.error !== 'canceled') console.warn('speech error', e.error, voice?.name);
        if (!started && !isRetry) return attempt(null, true);
        finish();
      };
      u.onend = end; u.onerror = end;
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.speak(u);
      setTimeout(() => {
        if (started || !live.has(u) || myEpoch !== epoch) return;
        console.warn('speech did not start', voice?.name || 'default voice', isRetry ? '(giving up)' : '(retrying)');
        live.delete(u); speechSynthesis.cancel();
        if (!isRetry) attempt(null, true); else setTimeout(finish, words.length * 300);
      }, 2500);
    };
    attempt(picked[agent], false);
  }));
  return speechChain;
}
const SENTENCE = /^[\s\S]*?[.!?]+["')\]]*(\s+|$)/;
function speakAll(agent, text) {
  let rest = text, m;
  while ((m = SENTENCE.exec(rest)) && m[0].trim()) { speakSentence(agent, m[0]); rest = rest.slice(m[0].length); }
  return speakSentence(agent, rest);
}

// ---------- who has the floor ----------
function detectName(t) {
  const s = t.toLowerCase();
  // includes common mishearings (speech engines often split or bend these names)
  if (/\b(e-?mails?|e mails?|a mail|i mail|imail|emil|inbox|mail|mails)\b/.test(s)) return 'email';
  if (/\b(research(er|ers)?|re search(er)?|searcher|resource?r|trending)\b/.test(s)) return 'researcher';
  if (/\b(edit(or|ors|er|ar)|aditor|editar|edit her|editted|script)\b/.test(s)) return 'editor';
  if (/\b(strateg(ist|ists|ies|y|ic|is)|tragedist|strategist's)\b/.test(s)) return 'strategist';
  return null;
}
// Clean up what the speech engine heard before it goes on screen: fix the usual
// mishearings of the team's names, capitalize, and end the sentence.
const FIXES = [
  [/\b(e-mail|e mail|a mail|i mail|imail|emil)\b/gi, 'Email'],
  [/\b(re search(er)?|resourcer|resource r)\b/gi, 'Researcher'],
  [/\b(aditor|editar|edit her|editer|editar)\b/gi, 'Editor'],
  [/\b(tragedist|strategest|strategis)\b/gi, 'Strategist'],
  [/\b(morning|hi|hey|hello|thanks|bye)(,?\s+)(tim|teem|teams)\b/gi, '$1$2team'],
];
const NAME_CASE = /\b(email|researcher|editor|strategist)\b(?=\s*[,!?.]|\s*$|\s+(what|how|can|could|please|tell|any|send|draft|give|your|you|thanks|thank))/gi;
function tidy(t) {
  for (const [re, to] of FIXES) t = t.replace(re, to);
  t = t.replace(NAME_CASE, (n) => n[0].toUpperCase() + n.slice(1).toLowerCase()).replace(/\bi\b/g, 'I').trim();
  if (!t) return t;
  t = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(t) ? t : t + (/^(what|how|why|when|where|who|which|can|could|would|will|is|are|do|does|did|any|should)\b/i.test(t) ? '?' : '.');
}

// Just a name ("Email." / "Hey Researcher") with nothing after it: the rest is probably coming.
const onlyName = (t) => detectName(t) && t.replace(/[^a-z\s-]/gi, '').trim().split(/\s+/).length <= 2;

// ---------- speech recognition ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let phrasesUnsupported = false;
function updateMic() {
  const want = joined && micOn; // stays on while agents talk, so the host can cut in
  if (!SR) return;
  if (want && !recRunning) startRec();
  if (!want && recRunning) rec.stop();
}
// Accent from config.json (speechLang); override with ?lang=en-IN, en-GB, en-US ... in the URL.
const speechLang = () => new URLSearchParams(location.search).get('lang') || cfg.speechLang;
function startRec() {
  rec = new SR(); rec.lang = speechLang(); rec.interimResults = true;
  rec.continuous = true;   // keep listening between sentences: no gap where words get lost
  rec.maxAlternatives = 3; // look at the engine's other guesses when finding an agent's name
  // Newer Chrome can be told which words to expect; older versions just ignore this.
  if ('SpeechRecognitionPhrase' in window && !phrasesUnsupported) {
    try { rec.phrases = Vocab.strongWords().slice(0, 100).map((w) => new SpeechRecognitionPhrase(w, 3)); } catch { phrasesUnsupported = true; }
  }
  rec.onstart = () => { recRunning = true; $('#mic').classList.add('listening'); };
  rec.onend = () => { recRunning = false; $('#mic').classList.remove('listening'); setTimeout(updateMic, 50); };
  rec.onerror = (e) => { if (e.error === 'phrases-not-supported') { phrasesUnsupported = true; return; } if (e.error !== 'no-speech' && e.error !== 'aborted') console.warn('speech recognition:', e.error); };
  rec.onresult = (e) => {
    // continuous mode: handle only results from resultIndex on; each final result is one utterance
    let text = '', final = false, alts = [];
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      text += r[0].transcript;
      if (r.isFinal) { final = true; for (let j = 1; j < r.length; j++) alts.push(r[j].transcript.trim()); }
    }
    text = text.trim();
    if (!text) return;
    // Voice-mode turn-taking: while the team talks, the mic only listens for "wait" / "stop".
    // Everything else it hears then (the agents' own voices, people nearby) is ignored.
    if (teamBusy()) {
      if (STOP_WORDS.test(text)) { interrupt(); setStatus("Go ahead, I'm listening"); restartRec(); }
      return;
    }
    if (Date.now() < quietUntil || isEcho(text)) return;   // tail of an agent's voice
    if (final && e.results[e.results.length - 1][0].confidence > 0 && e.results[e.results.length - 1][0].confidence < 0.4) return; // faint background voice
    if (final) text = Vocab.best([text, ...alts]);              // the guess with the most known words
    text = Vocab.fix(text);                                      // "and tropic" -> "Anthropic"
    if (cfg.showHostCaptions !== false) showCaption('host', (final ? tidy(text) : text).split(/\s+/), Infinity);
    if (final) {
      hideCaption(1600); // long enough to read the cleaned-up line
      // best guess missed the name but another guess has it: keep the best text, add the name
      if (!detectName(text)) { const n = alts.map(detectName).find(Boolean); if (n) text = `${NAMES[n]}, ${text}`; }
      hostSaid(tidy(text));
    }
  };
  try { rec.start(); } catch {}
}

// ---------- interruptions ----------
const words = (t) => t.toLowerCase().match(/[a-z0-9']+/g) || [];
const busy = () => speaking > 0 || turnAbort !== null;
// The team has the floor: a reply is queued, being written, or being spoken.
let pendingTurns = 0, quietUntil = 0;
const teamBusy = () => busy() || pendingTurns > 0 || Object.values(pendingByAgent).some((n) => n > 0);
const STOP_WORDS = /^\W*(wait|stop|hold on|hang on|one sec(ond)?|sorry|excuse me|ok(ay)? stop|pause)\b/i;
const restartRec = () => { try { rec?.abort(); } catch {} }; // drop audio heard so far; onend restarts it

// Watch who has the floor: show it, and flush the mic when it changes hands.
let floorWasTeam = false;
setInterval(() => {
  if (!joined) return;
  const team = teamBusy();
  if (team === floorWasTeam) return;
  floorWasTeam = team;
  document.body.classList.toggle('team-talking', team);
  if (team) setStatus(`Team is talking · say "wait" or ${TOUCH ? 'tap the call' : 'press Space'} to interrupt`);
  else { quietUntil = Date.now() + 700; restartRec(); setStatus('Listening…'); }
}, 150);
// Phones have no Space key: tap the call (the host video or a teammate's tile) to interrupt.
const TOUCH = matchMedia('(pointer: coarse)').matches;
for (const el of document.querySelectorAll('#host, .agent')) el.addEventListener('click', () => { if (joined && teamBusy()) { interrupt(); setStatus("Go ahead, I'm listening"); restartRec(); } });
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || /input|textarea/i.test(document.activeElement?.tagName) || !joined) return;
  e.preventDefault();
  if (teamBusy()) { interrupt(); setStatus("Go ahead, I'm listening"); restartRec(); }
});
// True when the mic picked up an agent's own voice from the speakers.
// Only checked while an agent is talking or just finished; common words don't count,
// so the host repeating an agent's phrase ("reply to the brand deal") is still heard.
const COMMON = new Set('the and you for that this with what are was can his her its our your they them then just yes yeah okay about have will from tell me'.split(' '));
function isEcho(text) {
  const now = Date.now();
  const pool = new Set(heard.filter((h) => h.until > now).flatMap((h) => words(h.text)));
  const w = words(text).filter((x) => x.length > 2 && !COMMON.has(x));
  if (!pool.size || w.length < 2) return false;
  return w.filter((x) => pool.has(x)).length / w.length >= 0.8;
}
function interrupt() {
  if (!teamBusy()) return;
  epoch++;
  turnAbort?.abort(); turnAbort = null;
  speechSynthesis.cancel();
  document.querySelectorAll('.agent.speaking, .agent.thinking').forEach((t) => t.classList.remove('speaking', 'thinking'));
  for (const k in pendingByAgent) pendingByAgent[k] = 0;
  hideCaption(0);
}

// ---------- the meeting loop ----------
let heldName = null, heldTimer = null;
function hostSaid(text) {
  if (!text) return;
  if (heldName) { clearTimeout(heldTimer); text = `${heldName} ${text}`; heldName = null; }
  else if (onlyName(text)) { heldName = text; heldTimer = setTimeout(() => { const t = heldName; heldName = null; queueTurn(t); }, NAME_WAIT_MS); return; }
  if (handOver(text)) return;
  if (isGreeting(text)) return greetRound(text);
  if (isGoodbye(text)) return goodbye(text);
  if (isThanks(text)) return thanks(text);
  if (isStandupStart(text)) return startStandup(text);
  queueTurn(text);
}

// "Let's start the standup" / "Morning team": each agent gives an update in turn, Strategist wraps up.
const isStandupStart = (t) => /\b(start|begin|kick off|let'?s (start|begin|do))\b.{0,25}\b(stand ?-?up|meeting|updates?|call)\b/i.test(t);
// "Good morning team", "Hi everyone", or just "Good morning" (unless it names one agent): everyone greets back.
const isGreeting = (t) => /^\W*(hi|hello|hey|good\s+(morning|afternoon|evening)|morning)\b/i.test(t) && words(t).length <= 6
  && (/\b(team|teams|tim|teem|everyone|everybody|guys|all|folks)\b/i.test(t) || /^\W*(hi|hello|hey)?\W*(good\s+)?(morning|afternoon|evening)?\W*$/i.test(t)) && !detectName(t);
// Small talk, handled like people do: short, and only who it was meant for.
const isGoodbye = (t) => words(t).length <= 10 && /\b(bye|goodbye|see (you|ya)|talk (to you )?later|catch you later|that'?s (all|it) for today|have a good (day|one))\b/i.test(t);
const isThanks = (t) => words(t).length <= 8 && /^\W*(ok(ay)?\W*|great\W*|perfect\W*|awesome\W*|nice\W*|cool\W*)?(thanks|thank you|thx|cheers)\b/i.test(t);
const TEAM_WORDS = /\b(team|teams|tim|everyone|everybody|guys|all|folks)\b/i;
// Each teammate has their own way of saying it, and hears who went before, so nobody parrots.
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const DIFFERENT = "Teammates who already spoke this round used their own words: use different words from all of them, don't copy their phrasing.";
function round(text, keys, ask, styles) {
  say(NAMES.host, text);
  const vibe = shuffle(styles);
  keys.forEach((k, i) => queueTurn(`${ask} Your style this time: ${vibe[i % vibe.length]}. ${DIFFERENT} Nothing else.`, { agent: k, quiet: true, cancelable: true, depth: 99, live: true }));
  floor = null; // nobody has the floor after small talk: the next question goes to whoever is named
}
// Where each teammate's name first appears, in order: "Thanks Email, over to the Researcher" -> email, researcher.
const NAME_RE = {
  email: /\b(e-?mails?|e mails?|a mail|i mail|imail|emil)\b/i,
  researcher: /\b(research(er|ers)?|re search(er)?|searcher|resource?r)\b/i,
  editor: /\b(edit(or|ors|er|ar)|aditor|editar|edit her)\b/i,
  strategist: /\b(strateg(ist|ists|is)|tragedist)\b/i,
};
const namesInOrder = (t) => Object.entries(NAME_RE).map(([k, re]) => ({ k, i: t.search(re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
const ACK = /\b(thanks|thank you|thx|cheers|great|perfect|awesome|got it)\b/i;
const MOVE_ON = /\b(move on|moving on|next|let'?s continue|over to|your turn|go ahead)\b/i;
const FILLER = new Set("let's lets let us move moving on to the over you your turn now go ahead next please and so ok okay alright right then with hey hi".split(' '));
const justHandOver = (t) => words(t.replace(/\b(e-?mails?|research(er)?|editor|strategist)\b/gi, '')).every((w) => FILLER.has(w));

// Talking like a person: thank one teammate and pass to another in one breath.
// The first gets a two-word "Sure!", then the next one takes the floor.
function handOver(text) {
  if (!ACK.test(text) && !MOVE_ON.test(text)) return false;
  const named = namesInOrder(text);
  let from, to, rest;
  if (named.length >= 2) { from = named[0].k; to = named[1].k; rest = text.slice(named[1].i); }
  else if (named.length === 1 && MOVE_ON.test(text) && floor && floor !== named[0].k) { from = floor; to = named[0].k; rest = text.slice(named[0].i); }
  else if (!named.length && MOVE_ON.test(text) && floor) { from = floor; to = STANDUP_ORDER[(STANDUP_ORDER.indexOf(from) + 1) % STANDUP_ORDER.length]; rest = ''; }
  else return false;
  if (from === to) return false;
  say(NAMES.host, text);
  if (ACK.test(text.slice(0, named[1]?.i ?? text.length)))
    queueTurn(`${NAMES.host} thanked you and is moving on to ${NAMES[to]}. Reply in one to three words, like "Sure!" or "Anytime." Nothing else.`, { agent: from, quiet: true, cancelable: true, depth: 99 });
  const ask = !rest || justHandOver(rest) ? `${NAMES.host} just handed the call to you. Give your quick update.` : rest;
  queueTurn(ask, { agent: to, quiet: true, cancelable: true, live: true });
  return true;
}

// Like a real call: one or two people answer for the room, not everyone.
const oneOrTwo = () => shuffle(STANDUP_ORDER).slice(0, Math.random() < 0.5 ? 1 : 2);
function goodbye(text) {
  round(text, detectName(text) ? [detectName(text)] : oneOrTwo(),
    `${NAMES.host} said "${text}" to end the call. Say bye back in one to four words.`,
    ['a plain "Bye!"', 'something like "See ya"', 'something like "Later, have a good one"', 'something like "Take care"', 'something like "Cheers, bye"']);
}
function thanks(text) {
  say(NAMES.host, text);
  // Thanked by name, or the person you were talking to. "Thanks team": one of them answers for everyone.
  const agent = detectName(text) || (!TEAM_WORDS.test(text) && floor) || STANDUP_ORDER[Math.floor(Math.random() * STANDUP_ORDER.length)];
  const extra = Math.random() < 0.2 ? ' If one detail really matters, you may add it in a few words; otherwise don\'t.' : '';
  queueTurn(`${NAMES.host} said "${text}". Acknowledge like a teammate in one to four words, like "Anytime!" or "You got it." Don't repeat or recap your task.${extra}`, { agent, quiet: true, depth: 99 });
}

// Like people joining a call: each says hello back, one after another. No updates until asked.
function greetRound(text) {
  round(text, oneOrTwo(),
    `${NAMES.host} just said "${text}" to the whole team. Greet back like a teammate joining a call, one to five words. No update, no question.`,
    ['short, like "Morning!"', 'casual, like "Hey hey"', 'warm, like "Good to see you"', 'upbeat, like "Hi! Ready when you are"', 'chill, like "Yo, morning"', 'friendly, saying the host\'s name']);
}
function startStandup(text) {
  say(NAMES.host, text);
  for (const k of STANDUP_ORDER) {
    const ask = k === 'strategist'
      ? 'Standup: you go last. Wrap up with the plan for today in two sentences.'
      : 'Standup: give your quick update.';
    queueTurn(ask, { agent: k, quiet: true, cancelable: true, depth: 99 });
  }
}

// Floor is decided the instant the host finishes, before any reply, and turns run in order.
// opts: agent (who answers), from (host or an agent key), quiet (don't log as host speech),
// cancelable (skip if the host interrupted before it started), depth (hand-offs so far).
function queueTurn(text, opts = {}) {
  const { from = 'host', quiet = false, cancelable = false, depth = 0, live = false } = opts;
  const agent = opts.agent || detectName(text) || floor || 'strategist';
  floor = agent;
  const textId = nextId;
  const prior = history.slice();
  if (!quiet) say(NAMES.host, text);
  const myEpoch = epoch;
  pendingTurns++;
  turnChain = turnChain.then(() => {
    if (cancelable && myEpoch !== epoch) return;  // host cut in: drop the rest of the standup / hand-off
    tile(agent).classList.add('thinking');
    // live: read the call as it is now, so a round's later speakers hear the earlier ones
    return runTurn({ text, textId: live ? nextId : textId, agent, prior: live ? history.slice() : prior, from, depth });
  }).catch((e) => {
    if (e.name === 'AbortError') return;
    console.error('turn failed', e); setStatus('connection problem');
  }).finally(() => { pendingTurns--; });
  if (!cancelable) tile(agent).classList.add('thinking');
}

async function runTurn({ text, textId, agent, prior, from = 'host', depth = 0 }) {
  const ac = new AbortController(); turnAbort = ac;
  let buf = '', speaker = agent, reply = '', unspoken = '', last = null, handoff = null;
  try {
  const r = await fetch('/api/turn', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ac.signal,
    body: JSON.stringify({ meeting, text, textId, agent, history: prior, from, depth }) });
  const reader = r.body.getReader(), dec = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
      if (msg.agent && msg.agent !== speaker) {
        // a second teammate picks up (e.g. Researcher sends, Editor confirms): close out the first one's line
        if (unspoken.trim()) last = speakSentence(speaker, unspoken);
        if (reply.trim()) say(NAMES[speaker], clean(reply).trim());
        reply = ''; unspoken = '';
        tile(speaker).classList.remove('thinking'); speaker = msg.agent; floor = speaker; tile(speaker).classList.add('thinking');
      }
      if (msg.delta) {
        reply += msg.delta; unspoken += msg.delta;
        let m;
        while ((m = SENTENCE.exec(unspoken)) && m[0].trim()) { last = speakSentence(speaker, m[0]); unspoken = unspoken.slice(m[0].length); }
      }
      if (msg.done) {
        if (unspoken.trim()) last = speakSentence(speaker, unspoken);
        unspoken = '';
        if (msg.job) runScriptJob(msg.job);
        if (msg.handoff) handoff = msg.handoff;
        if (msg.actions?.length) console.log('backend commands sent:', msg.actions);
      }
    }
  }
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  } finally {
    if (turnAbort === ac) turnAbort = null;
    tile(speaker).classList.remove('thinking');
    const cut = ac.signal.aborted;
    if (reply.trim()) say(NAMES[speaker], clean(reply).trim() + (cut ? ` (cut off by ${NAMES.host})` : ''));
  }
  if (ac.signal.aborted) return null;
  // Agent asked a teammate something: that teammate answers next, on the call.
  if (handoff) queueTurn(handoff.question, { agent: handoff.to, from: speaker, quiet: true, cancelable: true, depth: depth + 1 });
  return last;
}

async function runScriptJob(job) {
  tile('editor').classList.add('working');
  try {
    const r = await fetch('/api/script', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(job) });
    const { script } = await r.json();
    // Like a co-worker: no interrupting the call. The script arrives as a quiet message.
    $('#scriptText').textContent = script;
    say(NAMES.editor, `(sent ${NAMES.host} the finished script for "${job.topic}" as a message)`);
    tile('editor').classList.add('has-update');
    notify('Editor sent you the script', `${job.topic}`, () => { $('#panel').hidden = false; tile('editor').classList.remove('has-update'); });
  } catch {
    notify('Editor', "Couldn't finish the script. Ask again later.");
  } finally { tile('editor').classList.remove('working'); }
}

function notify(title, body = '', onClick) {
  const n = document.createElement('button');
  n.className = 'toast';
  n.innerHTML = '<b></b><span></span>';
  n.querySelector('b').textContent = title; n.querySelector('span').textContent = body;
  n.onclick = () => { onClick?.(); n.remove(); };
  $('#toasts').append(n);
  setTimeout(() => n.classList.add('fade'), 7000);
  setTimeout(() => n.remove(), 8000);
}

// ---------- UI wiring ----------
$('#joinBtn').onclick = async () => {
  unlockSpeech();
  $('#join').hidden = true; joined = true;
  fetch('/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ meeting }) });
  const t0 = Date.now();
  setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('#timer').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
  try { $('#cam').srcObject = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); } catch { setStatus('camera/mic blocked, use typed input'); }
  if (!SR) setStatus('speech recognition needs Chrome, use typed input');
  updateMic();
};
$('#mic').onclick = () => { micOn = !micOn; $('#mic').classList.toggle('off', !micOn); updateMic(); };
$('#camBtn').onclick = () => { const s = $('#cam').srcObject; if (!s) return; const on = !s.getVideoTracks()[0].enabled; s.getVideoTracks()[0].enabled = on; $('#camBtn').classList.toggle('off', !on); };
$('#script').onclick = () => { $('#panel').hidden = !$('#panel').hidden; tile('editor').classList.remove('has-update'); };
$('#close').onclick = () => ($('#panel').hidden = true);
$('#copy').onclick = () => navigator.clipboard.writeText($('#scriptText').textContent);
$('#end').onclick = () => location.reload();
$('#typed').onsubmit = (e) => { e.preventDefault(); const v = $('#typedIn').value.trim(); $('#typedIn').value = ''; if (v && joined) { interrupt(); hostSaid(v); } };
