# AI Standup

A daily voice standup with your own team of Claude agents. You join a video-call style page, talk out loud, and four AI teammates answer with voice, captions, and real work behind the scenes.

| Teammate | What it does |
|---|---|
| **Email** | Gives you the inbox headline, drafts replies, and flags emails. It uses a dummy inbox for now. |
| **Researcher** | Searches the web **once a day** and brings you 3 trending topics to pick from. |
| **Editor** | Writes a short video script for the topic you pick, after the call, and pings you when it's ready. |
| **Strategist** | Answers general questions, such as what to post first or when to post. It sees everything the team knows. |

The agents share a **team board**, so what one learns, all of them know. They can also **hand questions to each other** during the call. For example, the Strategist can ask the Researcher which topic is spiking.

> Built with Claude Code by **Techno Ravan** ([YouTube](https://www.youtube.com/@techno_ravan) · [Instagram](https://www.instagram.com/techno_ravan/) · [TikTok](https://www.tiktok.com/@techno_ravan)). It runs on your own Claude login, with **no API key needed**.

---

## What you need

- **Node.js 20 or newer**: check with `node -v`. Download it from [nodejs.org](https://nodejs.org).
- **Claude Code**, signed in to a Claude plan that includes it: install it from [claude.com/claude-code](https://claude.com/claude-code), then run `claude` once and sign in.
- **Google Chrome**: the app uses Chrome's built-in speech recognition and text-to-speech.
- **Headphones** (recommended): without them, the mic can hear the agents and cut them off.

## Quick start

```bash
git clone https://github.com/Nayan014/standup-with-agents.git
cd standup-with-agents
npm start
```

**Before your first call, put your own name in `config.json`.** It ships with `"hostName": "Techno Ravan"`, and the agents call you by that name:

```json
"hostName": "Your Name",
```

Then open **http://localhost:3000** in Chrome, click **Join meeting**, and allow the microphone and camera.

To try it without using any Claude usage, run demo mode. It gives fixed answers and needs no login:

```bash
npm run demo
```

There's nothing to `npm install`; the app has no dependencies.

## How to use it

Talk naturally. Some things to try:

| Say | What happens |
|---|---|
| "Let's start the standup" / "Morning team" | Each agent gives a quick update in turn. The Strategist wraps up with today's plan. |
| "Email, what's the update?" | Email gives the inbox headline. |
| "Tell them I'm interested, ask for the budget" | Email confirms and records a `draft_reply` command. You're still talking to Email, so you don't need to say its name again. |
| "Researcher, what's trending?" | The Researcher reads out today's 3 topics. |
| "Go with number 2" | The Editor takes topic 2 and writes the script after the call. You get a notification when it's ready. |
| "Strategist, when should I post?" | The Strategist gives an opinion and a next step. It may ask you something back. |

**How the conversation flows**
- **Say a name to talk to an agent.** If you don't say a name, the agent you were just talking to answers.
- **Interrupt anytime.** Start speaking and the agent stops mid-sentence.
- **Typing works too.** Use the box under the call if you'd rather type, or if the mic isn't working.
- **Scripts arrive quietly.** A notification and a dot on the Editor tile appear when a script is ready. Tap either one to read it.

## Settings: `config.json`

```json
{
  "hostName": "Techno Ravan",     // change to YOUR name: the agents call you this
  "meetingTitle": "Morning standup",
  "speechLang": "en-IN",          // your accent: en-IN, en-US, en-GB, en-AU ...
  "researchTopic": "AI",          // what the Researcher looks for every day
  "researchEveryHours": 24,       // how often it researches
  "turnModel": "sonnet",          // live replies ("haiku" is faster)
  "workModel": "sonnet",          // research and scripts
  "port": 3000
}
```

(`config.json` itself can't contain comments; they're only shown here to explain each setting.)

You can also try another accent for one session by adding `?lang=en-GB` to the URL.

## How it works

```
                  ┌────────────── Team board (data/board.json) ──────────────┐
                  │ topics · chosen topic · script · tasks · inbox            │
                  └──────▲───────────▲───────────▲───────────▲───────────────┘
                     read/write  read/write  read/write  read/write
                  ┌──────┴───┐ ┌─────┴────┐ ┌────┴───┐ ┌─────┴──────┐
 You (voice) ───▶ │  Email   │ │Researcher│ │ Editor │ │ Strategist │
                  └──────────┘ └──────────┘ └────────┘ └────────────┘
                        ◀──── agents can ask each other questions ────▶
```

- **Each agent is its own Claude session.** One long-running `claude` process per agent, started when you join. Replies stream back word by word, so an agent usually starts talking in about half a second.
- **The team board** (`data/board.json`) is the shared memory. Every agent sees it before it speaks. It's saved to disk, so tomorrow's standup remembers today's tasks.
- **Hidden commands.** When you give an agent a task, it says a short confirmation out loud and adds a hidden tag like `[[ACTION {"type":"draft_reply",...}]]`. The server removes the tag before it's spoken, checks it, and updates the board. Every command is also written to `data/actions.log`.
- **Hand-offs.** An agent can add `[[ASK {"to":"researcher","question":"..."}]]` to ask a teammate, who then answers on the call. A hand-off can be passed on once more at most, so the agents never loop.
- **Daily research.** On startup, and every hour after, the server checks whether the topics are older than `researchEveryHours`. If they are, the Researcher runs a web search in the background. The call never waits for it.
- **Voice** uses Chrome's speech recognition for your speech and your Mac's or PC's built-in voices for the agents. It's local and fast, but basic in quality.

### Files

```
config.json          your settings
server/
  index.js           web server, turns, commands, hand-offs
  session.js         keeps one live Claude session per agent
  agents.js          the four agents: personalities, rules, allowed commands
  board.js           the shared team board (+ dummy inbox)
  research.js        the Researcher's daily job
  claude.js          one-shot Claude calls (research, scripts)
  config.js          loads config.json and .env
web/
  index.html  style.css  app.js     the call UI, voice, captions, interruptions
data/                created on first run: board.json, actions.log
```

Useful URLs while it runs:
- `http://localhost:3000/api/board` shows the current team board.
- `POST http://localhost:3000/api/research` forces a fresh research run.

## Make it yours

- **Change an agent's personality or job:** edit its prompt in `server/agents.js`.
- **Give an agent new commands:** add a name to `ACTIONS` in `server/agents.js`, then decide what it does to the board in `applyAction` in `server/index.js`.
- **Connect a real inbox:** replace `DUMMY_INBOX` in `server/board.js` with your mail provider's data, and make `email.send_reply` really send. Keep sending behind your approval.
- **Start fresh:** stop the server and delete the `data/` folder.

## Troubleshooting

| Problem | Fix |
|---|---|
| Agents never speak, or the page looks outdated | An old service worker may be caching `localhost:3000`. In Chrome DevTools (Cmd+Option+I), go to **Application**, open **Service workers** and click **Unregister**. Then hard-reload with Cmd+Shift+R. You can also change `port` in `config.json`. |
| No sound | Click **Join meeting** first, because Chrome only plays speech after a click. Check the tab isn't muted and that you're using the output device you expect. |
| It misses or mishears your words | Set `speechLang` to your accent, such as `en-IN`. Speak a little slower. Use the typed box as a backup. |
| Agents interrupt themselves | Use headphones. The mic is hearing the speakers. |
| "Failed to authenticate" in the terminal | Run `claude auth login` and sign in again. |
| The topics are demo topics | Research failed, for example because you're offline. It retries every hour. To force a new run, `POST /api/research`. |
| Replies feel slow | The first question after Join is slower while the agents warm up. Set `"turnModel": "haiku"` for faster replies. |

## Limits

- **Email is a dummy.** Commands are recorded and update the board, but no real email is read or sent.
- **Chrome only.** Speech recognition is most reliable in Chrome.
- **Basic voices.** The agents use your system's text-to-speech voices.
- **Uses your Claude plan.** Every turn uses your Claude plan's usage. Each agent keeps one live Claude session while the server runs.

## Follow Techno Ravan

This project is from the Techno Ravan channel. Watch the video of how it was built, and get more AI builds:

- YouTube: https://www.youtube.com/@techno_ravan
- Instagram: https://www.instagram.com/techno_ravan/
- TikTok: https://www.tiktok.com/@techno_ravan

## License

MIT. See [LICENSE](LICENSE). Use it, change it, and share it.
