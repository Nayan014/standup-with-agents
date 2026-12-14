<div align="center">

# Standup with Agents

**Your daily morning standup, with a team of AI agents.**

Join a video call, speak naturally, and four Claude-powered teammates reply out loud with live captions. They share what they know, ask each other questions, and keep working after the call.

[![License: MIT](https://img.shields.io/badge/License-MIT-d97757.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-success)
![Runs on Claude Code](https://img.shields.io/badge/runs%20on-Claude%20Code-d97757)

[Quick start](#-quick-start) · [How to use it](#-how-to-use-it) · [How it works](#-how-it-works) · [Customize](#-make-it-yours) · [Troubleshooting](#-troubleshooting)

</div>

---

## ✨ Meet the team

| | Teammate | What it does |
|---|---|---|
| ✉️ | **Email** | Gives you the inbox headline, drafts replies and flags what matters. It uses a demo inbox, so you don't connect your real email. |
| 🔍 | **Researcher** | Searches the web **once a day** and brings 3 trending topics to the standup. |
| ✍️ | **Editor** | Takes the topic you pick and writes a short video script **after the call**. You get a notification when it's ready. |
| 🎯 | **Strategist** | Answers your general questions, such as what to post first or when to post. It sees everything the team knows. |

## 🚀 Highlights

- 🎙️ **Talk naturally.** Voice in and voice out, with one-line live captions that never cover your face.
- ⚡ **Fast replies.** Each agent keeps a live Claude session open, so it usually starts speaking in about half a second.
- ✋ **Interrupt anytime.** Start talking and the agent stops mid-sentence, like a real call.
- 🧠 **Shared team board.** What one agent learns, they all know, and it's still there tomorrow.
- 🤝 **Agents talk to each other.** The Strategist can ask the Researcher a question, and the Researcher answers on the call.
- 📋 **Standup mode.** Say "Let's start the standup" and each agent gives an update in turn.
- 🔑 **No API key needed.** It runs on your own Claude Code login.
- 📦 **Zero dependencies.** Plain Node.js and the browser. Nothing to `npm install`.

---

## 📋 Requirements

| You need | Why | How to check |
|---|---|---|
| **Node.js 20+** | Runs the local server | `node -v` · [download](https://nodejs.org) |
| **Claude Code**, signed in | Powers the agents with your Claude plan | `claude --version` · [install](https://claude.com/claude-code) |
| **Google Chrome** | Built-in speech recognition and voices | Most reliable in Chrome |
| **Headphones** *(recommended)* | Stops the mic from hearing the agents | |

> Claude Code needs a Claude plan that includes it. Each turn of the conversation uses your plan's usage.

## ⚡ Quick start

**1. Get the code**

```bash
git clone https://github.com/Nayan014/standup-with-agents.git
cd standup-with-agents
```

**2. Put your name in `config.json`.** The agents call you by this name:

```json
"hostName": "Your Name",
```

**3. Start it**

```bash
npm start
```

**4. Join the call.** Open **http://localhost:3000** in Chrome, click **Join meeting**, and allow the microphone and camera.

> 💡 **Just want a look first?** Run `npm run demo`. It gives fixed answers, makes no Claude calls and needs no login.

---

## 🗣️ How to use it

Talk the way you would to coworkers.

| You say | What happens |
|---|---|
| *"Let's start the standup"* or *"Morning team"* | Each agent gives a quick update. The Strategist wraps up with today's plan. |
| *"Email, what's the update?"* | Email gives you the inbox headline. |
| *"Tell them I'm interested, ask for the budget"* | Email confirms and drafts the reply. You were already talking to Email, so you don't need to say its name. |
| *"Researcher, what's trending?"* | You hear today's 3 topics. |
| *"Go with number two"* | The Editor takes topic 2 and writes the script after the call. |
| *"Strategist, when should I post?"* | You get a clear opinion and a next step. It may ask you something back. |

**Conversation rules**

- **Say a name** to talk to an agent. If you don't, the agent you were just talking to answers.
- **Interrupt** whenever you like. The agent stops and listens.
- **Type** in the box under the call if you prefer.
- **Scripts arrive quietly.** A notification and a dot on the Editor tile appear when a script is ready. Tap either to read it.

---

## ⚙️ Configuration

All settings live in [`config.json`](config.json):

| Setting | Default | What it does |
|---|---|---|
| `hostName` | `"Techno Ravan"` | **Your name.** The agents call you by it. Change it first. |
| `meetingTitle` | `"Morning standup"` | The title shown on the call. |
| `speechLang` | `"en-IN"` | Your accent for speech recognition: `en-IN`, `en-US`, `en-GB`, `en-AU` and others. |
| `researchTopic` | `"AI"` | What the Researcher looks for every day. |
| `researchEveryHours` | `24` | How often the Researcher refreshes the topics. |
| `turnModel` | `"sonnet"` | The model for live replies. `"haiku"` is faster. |
| `workModel` | `"sonnet"` | The model for research and scripts. |
| `port` | `3000` | The local port. |

<details>
<summary><b>Environment variables and extras</b></summary>

<br>

Every setting can also be overridden with an environment variable or a `.env` file. See [`.env.example`](.env.example).

- **Try another accent for one session:** open `http://localhost:3000/?lang=en-GB`.
- **Use the Anthropic API instead of Claude Code:** set `ANTHROPIC_API_KEY` in `.env`. This is pay-per-use, and replies aren't streamed.
- **Demo mode:** `MOCK=1` or `npm run demo`.

</details>

---

## 🧩 How it works

```mermaid
flowchart LR
  You(["🎙️ You"]) -- voice --> Browser["Call page<br/>(Chrome)"]
  Browser -- "your words" --> Server["Local server"]
  Server --> E["✉️ Email"]
  Server --> R["🔍 Researcher"]
  Server --> Ed["✍️ Editor"]
  Server --> S["🎯 Strategist"]
  E & R & Ed & S <--> Board[("🧠 Team board")]
  Server -- "streamed replies" --> Browser
  Browser -- "voice + captions" --> You
  Daily["⏰ Daily research"] --> Board
```

- **One live Claude session per agent.** When you join, each agent starts its own `claude` process with its own personality. Replies stream back word by word, and the browser speaks each sentence as soon as it arrives.
- **Team board** (`data/board.json`). This is the shared memory: topics, the chosen topic, the script, tasks and the inbox. Every agent reads it before speaking. It's saved to disk, so it carries over between days.
- **Hidden commands.** When you give an agent a task, it confirms out loud and also adds a hidden tag, for example `[[ACTION {"type":"draft_reply", ...}]]`. The server removes the tag before it's spoken, checks it, and updates the board. Every command is also logged to `data/actions.log`.
- **Hand-offs.** An agent can ask a teammate with `[[ASK {"to":"researcher", ...}]]`, and the teammate answers on the call. A hand-off can be passed on once more at most, so the agents never loop.
- **Daily research.** The server checks every hour and only searches again when the topics are older than `researchEveryHours`. The call never waits for a web search.
- **Voice** uses Chrome's speech recognition for your speech and your computer's built-in voices for the agents. Both are local and fast.

<details>
<summary><b>Project structure</b></summary>

<br>

```
standup-with-agents/
├── config.json          your settings
├── server/
│   ├── index.js         web server, turns, commands, hand-offs
│   ├── session.js       one live Claude session per agent
│   ├── agents.js        the four agents: personalities, rules, commands
│   ├── board.js         shared team board (+ demo inbox)
│   ├── research.js      the Researcher's daily job
│   ├── claude.js        one-off Claude calls (research, scripts)
│   └── config.js        loads config.json and .env
├── web/
│   ├── index.html       the call page
│   ├── style.css        warm, Claude-inspired dark theme
│   └── app.js           voice, captions, interruptions, standup mode
└── data/                created on first run (git-ignored)
```

**Useful while it runs:**
- `GET /api/board` shows the current team board.
- `POST /api/research` forces a fresh research run.

</details>

---

## 🛠️ Make it yours

| I want to… | Do this |
|---|---|
| Change an agent's personality or job | Edit its prompt in [`server/agents.js`](server/agents.js). |
| Give an agent a new command | Add it to `ACTIONS` in `server/agents.js`, then handle it in `applyAction` in [`server/index.js`](server/index.js). |
| Research something other than AI | Set `researchTopic` in `config.json`, for example `"fitness"`. |
| Connect a real inbox | Replace `DUMMY_INBOX` in [`server/board.js`](server/board.js) with your mail provider's data. Keep sending behind your approval. |
| Start fresh | Stop the server and delete the `data/` folder. |

---

## 🩺 Troubleshooting

<details>
<summary><b>Agents never speak, or the page looks outdated</b></summary>

An old service worker from another project may be caching `localhost:3000`.
1. Open Chrome DevTools with **Cmd+Option+I** (or **Ctrl+Shift+I**).
2. Go to **Application**, open **Service workers** and click **Unregister**.
3. Hard-reload with **Cmd+Shift+R**.

You can also change `port` in `config.json`.
</details>

<details>
<summary><b>No sound</b></summary>

Click **Join meeting** first, because Chrome only plays speech after you click on the page. Then check that the tab isn't muted and that sound is going to the output device you expect.
</details>

<details>
<summary><b>It misses or mishears what I say</b></summary>

Set `speechLang` in `config.json` to your accent, for example `en-IN` for Indian English. Speak a little slower, and use the typed box as a backup.
</details>

<details>
<summary><b>Agents keep cutting themselves off</b></summary>

The mic is hearing your speakers. Use headphones.
</details>

<details>
<summary><b>"Failed to authenticate" in the terminal</b></summary>

Run `claude auth login` and sign in again.
</details>

<details>
<summary><b>The topics are demo topics</b></summary>

The research failed, for example because you're offline. It retries every hour. To force a new run, `POST http://localhost:3000/api/research`.
</details>

<details>
<summary><b>Replies feel slow</b></summary>

The first question after you join is slower while the agents warm up. For faster replies, set `"turnModel": "haiku"`.
</details>

---

## ⚠️ Limitations

- **The email agent is a demo.** Its commands update the team board, but no real email is read or sent.
- **Chrome is recommended.** Speech recognition in other browsers is limited.
- **Voices are basic.** The agents use your operating system's built-in voices.
- **It uses your Claude plan.** Each agent keeps a live session while the server runs.

## 🤝 Contributing

Ideas and improvements are welcome. Open an issue, or fork the repo and send a pull request.

## 📺 Follow Techno Ravan

This project was built on the **Techno Ravan** channel. Watch how it was made, and get more AI builds:

<p>
  <a href="https://www.youtube.com/@techno_ravan"><img alt="YouTube" src="https://img.shields.io/badge/YouTube-@techno__ravan-FF0000?logo=youtube&logoColor=white"></a>
  <a href="https://www.instagram.com/techno_ravan/"><img alt="Instagram" src="https://img.shields.io/badge/Instagram-@techno__ravan-E4405F?logo=instagram&logoColor=white"></a>
  <a href="https://www.tiktok.com/@techno_ravan"><img alt="TikTok" src="https://img.shields.io/badge/TikTok-@techno__ravan-000000?logo=tiktok&logoColor=white"></a>
</p>

## 📄 License

[MIT](LICENSE) © 2026 Techno Ravan. You're free to use, change and share it.

<div align="center">
<sub>Built with Claude Code · Not affiliated with Anthropic</sub>
</div>
