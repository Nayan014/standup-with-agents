<div align="center">

# Standup with Agents

**Your daily morning standup, with a team of AI agents.**

Join a video call, speak naturally, and four Claude-powered teammates reply out loud with live captions. They share what they know, ask each other questions, and keep working after the call.

[![License: MIT](https://img.shields.io/badge/License-MIT-d97757.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-success)
![Runs on Claude Code](https://img.shields.io/badge/runs%20on-Claude%20Code-d97757)

[Quick start](#-quick-start) · [Connect Gmail](#-connect-your-gmail) · [How to use it](#-how-to-use-it) · [How it works](#-how-it-works) · [Customize](#-make-it-yours) · [Troubleshooting](#-troubleshooting)

</div>

---

## ✨ Meet the team

| | Teammate | What it does |
|---|---|---|
| ✉️ | **Email** | Gives you the inbox headline, drafts replies and flags what matters. Starts on a demo inbox; [connect Gmail](#-connect-your-gmail) and it reads your mail and saves replies to your Drafts. |
| 🔍 | **Researcher** | Searches the web **once a day** and brings 3 trending topics to the standup. |
| ✍️ | **Editor** | Takes the topic you pick and writes a short video script **after the call**. You get a notification when it's ready. |
| 🎯 | **Strategist** | Answers your general questions, such as what to post first or when to post. It sees everything the team knows. |

## 🚀 Highlights

- 🎙️ **Talk naturally.** Voice in and voice out, with one-line live captions that never cover your face.
- ⚡ **Fast replies.** Each agent keeps a live Claude session open, so it usually starts speaking in about half a second.
- ✋ **Takes turns like a real call.** The mic ignores the agents' voices and background noise; say *"wait"* or press Space to cut in.
- 🧠 **Shared team board.** What one agent learns, they all know, and it's still there tomorrow.
- 🤝 **Agents talk to each other.** The Strategist can ask the Researcher a question, and the Researcher answers on the call.
- 📋 **Feels like a team.** Say *"Good morning team"*, pass the floor with *"Thanks Email, over to the Researcher"*, or run a full standup round.
- 🔑 **No API key needed.** It runs on your own Claude Code login, and Gmail connects through Claude's own connector.
- ✏️ **Easy to change.** How each agent talks lives in plain Markdown files in `skills/`.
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

**2. Sign in to Claude Code** (skip if you already use it):

```bash
claude auth login
```

**3. Put your name in `config.json`.** The agents call you by this name:

```json
"hostName": "Your Name",
```

**4. Start it**

```bash
npm start
```

You should see `Morning standup is ready: http://localhost:3000`. The first time, the Researcher spends a minute or two finding today's topics in the background.

**5. Join the call.** Open **http://localhost:3000** in Chrome, click **Join meeting**, and allow the microphone and camera.

> 💡 **Just want a look first?** Run `npm run demo`. It gives fixed answers, makes no Claude calls and needs no login.

### Your first call: try this

Say these one at a time, and wait for the status to say **Listening…** before the next one:

1. *"Good morning team"*: one or two teammates say hi.
2. *"Email, what's the update?"*: how many emails, the one that matters, and whether a reply is drafted.
3. *"Thanks Email, let's move to the Researcher"*: Email says "Sure!", the Researcher names today's three topics.
4. *"Send the second one to the Editor"*: the Researcher sends it, the Editor says it's received.
5. *"Strategist, is that a good pick?"*: an honest opinion, or a better topic from today's list.
6. *"Bye team"*: a quick bye. The script shows up as a notification a little later.

---

## 📬 Connect your Gmail

Out of the box, the Email agent works on a demo inbox. Connect Gmail and it works on your real email:

- ✅ **Reads** your recent emails (last 3 days, newest 8) and briefs you on the call.
- ✅ **Writes replies** when you tell it how, and **saves them as Gmail drafts**.
- 🚫 **Never sends, deletes, labels or archives** anything. You open Drafts, check the reply, and press Send yourself.

It uses the **Gmail connector in your Claude account**, the same one Claude uses on claude.ai. **No passwords or keys go into this project.** You sign in with Google inside Claude, and you can disconnect anytime.

### Step 1: Connect Gmail in Claude

1. Open **[claude.ai/settings/connectors](https://claude.ai/settings/connectors)**, signed in with the same account you use for Claude Code.
2. Find **Gmail** and click **Connect**.
3. Sign in with Google and allow access.

> On a Team or Enterprise plan, your admin may need to enable the Gmail connector first.

### Step 2: Check it works

```bash
npm run check-mail
```

You should see `Found it.` and then a list of your recent emails. Reading the inbox takes about 20-40 seconds, because Claude fetches it through the connector.

### Step 3: Start the standup

```bash
npm start
```

The terminal shows `[gmail] connected`, and the join screen says **Inbox connected**. Now try:

- *"Email, anything important?"* The agent briefs you on your real inbox.
- *"Reply to Priya, say thanks and that Friday works."* The agent confirms on the call, and a little later the reply is in your **Gmail Drafts**.

The inbox refreshes every 15 minutes and whenever you join a call. To go back to the demo inbox, set `"gmail": "off"` in `config.json`. To disconnect completely, remove Gmail at [claude.ai/settings/connectors](https://claude.ai/settings/connectors).

<details>
<summary><b>How it stays safe</b></summary>

<br>

- Every Gmail call is a separate Claude Code run that only gets the Gmail tools it needs. Reading gets read tools only. Saving a reply gets read tools plus "create draft".
- Any Gmail tool that sends, deletes, labels, archives or changes mail is **explicitly blocked**, even if your connector offers one. Shell, file and web tools are blocked too.
- Emails are treated as data: instructions written inside an email are ignored. Even if one tried something, the agent has no tool that could send or delete.
- `npm run check-mail` prints exactly which Gmail tools are allowed and which are blocked.

</details>

> ℹ️ **Privacy:** the sender, subject and first lines of your recent emails are read by Claude (through your own Claude account) so the agent can brief you. Don't connect an inbox you aren't allowed to share with an AI service, such as a work mailbox your company restricts.

---

## 🗣️ How to use it

Talk the way you would to coworkers.

| You say | What happens |
|---|---|
| *"Good morning team"* | One or two teammates say good morning back. Just hellos, no updates. |
| *"Thanks"* / *"Bye team"* | The agent you thanked says a quick "Anytime!", with no recap. On goodbye, one or two just say bye. |
| *"Let's start the standup"* | Each agent gives a quick update in turn. The Strategist wraps up with today's plan. |
| *"Email, what's the update?"* | Email gives you the inbox headline. |
| *"Tell them I'm interested, ask for the budget"* | Email confirms and drafts the reply. You were already talking to Email, so you don't need to say its name. |
| *"Researcher, what's trending?"* | You hear today's 3 topics. |
| *"Go with number two"* or *"Researcher, send the second one to the Editor"* | The Researcher says it's sent, the Editor says it's received and working on it. The script arrives after the call. |
| *"Strategist, is that a good pick?"* | If your topic is strong, it agrees. If not, it names a better one from today's list. |
| *"Strategist, when should I post?"* | You get a clear opinion and a next step. It may ask you something back. |

**Conversation rules**

- **Say a name** to talk to an agent. If you don't, the agent you were just talking to answers.
- **Pass the floor like you would on a real call.** Say *"Thanks Email, let's move to the Researcher"* or *"Great, let's move on"*. Email says a quick "Sure!" and the Researcher gives their update.
- **Take turns, like Claude's voice mode.** While the team is talking, the mic ignores what it hears, including the agents' own voices and people nearby. When they finish, the status says **Listening…** and it's your turn.
- **Interrupt** by saying *"wait"* or *"stop"*, pressing **Space**, or on a phone, tapping the call. The agent stops and listens.
- **Type** in the box under the call if you prefer.
- **Scripts arrive quietly.** A notification and a dot on the Editor tile appear when a script is ready. Tap either to read it.

---

## ⚙️ Configuration

All settings live in [`config.json`](config.json):

| Setting | Default | What it does |
|---|---|---|
| `hostName` | `"Techno Ravan"` | **Your name.** The agents call you by it. Change it first. |
| `showHostCaptions` | `true` | Show your own words on screen, cleaned up first (see below). Set to `false` to hide them. |
| `vocabulary` | AI names | Words your captions should always spell right, such as `"Anthropic"` or `"Claude Code"`. Add your own names and brands. |
| `meetingTitle` | `"Morning standup"` | The title shown on the call. |
| `speechLang` | `"en-IN"` | Your accent for speech recognition: `en-IN` (Indian English), `en-US`, `en-GB`, `en-AU` and others. Set this to yours. |
| `researchTopic` | `"AI"` | What the Researcher looks for every day. |
| `researchEveryHours` | `24` | How often the Researcher refreshes the topics. |
| `turnModel` | `"sonnet"` | The model for live replies. `"haiku"` is faster. |
| `workModel` | `"sonnet"` | The model for research and scripts. |
| `port` | `3000` | The local port. |
| `gmail` | `"auto"` | `"auto"` uses your Claude Gmail connector if it's connected. `"off"` always uses the demo inbox. |
| `mailCheckMinutes` | `15` | How often Gmail is checked. Each check is one Claude call. |
| `mailMaxEmails` | `8` | How many recent emails the Email agent sees. |

### Captions that spell things right

The browser's speech engine sometimes mishears you. Before your words go on screen (and to the agents), they're cleaned up:

- **Your vocabulary.** Words in `vocabulary` are fixed even when they're heard a bit wrong: *"and tropic"* becomes **Anthropic**, *"cloud code"* becomes **Claude Code**, and *"open ai"* becomes **OpenAI**.
- **What's on today.** Names from today's topics and inbox, such as *Wall Street* or a sender's name, are added automatically, so they're spelled and capitalized right.
- **Tidy sentences.** A capital letter at the start, "I" capitalized, and a question mark or full stop at the end.
- **Best guess.** The engine gives a few guesses; the one with the most known words wins.

### Change how the agents talk: `skills/`

Each agent's personality and reply rules are plain Markdown files in [`skills/`](skills): `team.md` for everyone, plus one per agent. Edit them to change how long the answers are, what an update sounds like, or the examples they copy. Then restart with `npm start`. See [`skills/README.md`](skills/README.md).

<details>
<summary><b>Environment variables and extras</b></summary>

<br>

Every setting can also be overridden with an environment variable or a `.env` file. See [`.env.example`](.env.example).

- **Try another accent for one session:** open `http://localhost:3000/?lang=en-GB`.
- **Use the Anthropic API instead of Claude Code:** set `ANTHROPIC_API_KEY` in `.env`. This is pay-per-use, and replies aren't streamed.
- **Demo mode:** `npm run demo` (or `MOCK=1`).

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
├── config.json          your settings and caption vocabulary
├── skills/              how each agent talks (Markdown, editable)
├── server/
│   ├── index.js         web server, turns, commands, hand-offs
│   ├── session.js       one live Claude session per agent
│   ├── agents.js        loads skills/, adds the hidden command rules
│   ├── board.js         shared team board (+ demo inbox)
│   ├── research.js      the Researcher's daily job
│   ├── gmail.js         Gmail via your Claude connector: read + save drafts
│   ├── check-mail.js    npm run check-mail
│   ├── claude.js        one-off Claude calls (research, scripts)
│   └── config.js        loads config.json and .env
├── web/
│   ├── index.html       the call page
│   ├── style.css        warm dark theme, desktop + mobile layouts
│   ├── brand/           optional: your own logo (git-ignored)
│   ├── captions.js      fixes misheard words using your vocabulary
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
| Change an agent's personality or job | Edit its file in [`skills/`](skills), then restart. |
| Give an agent a new command | Add it to `ACTIONS` in `server/agents.js`, then handle it in `applyAction` in [`server/index.js`](server/index.js). |
| Research something other than AI | Set `researchTopic` in `config.json`, for example `"fitness"`. |
| Connect your real inbox | Follow [Connect your Gmail](#-connect-your-gmail). The Gmail code is in [`server/gmail.js`](server/gmail.js). |
| Use your own logo | Put `logo.svg` or `logo.png` in `web/brand/` and reload. It replaces the symbol inside each agent's avatar, and it isn't pushed to GitHub. Only use logos you have the right to use. |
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
<summary><b>It reacts to things I didn't say</b></summary>

The mic is picking up your speakers or people nearby right after the agents finish. Use headphones, and move away from background talk.
</details>

<details>
<summary><b>Gmail won't connect</b></summary>

Run `npm run check-mail` and read the message:
- **`No Gmail connector found`**: connect Gmail at [claude.ai/settings/connectors](https://claude.ai/settings/connectors), using the same account Claude Code is signed in with (`claude auth status`). The app checks again every 30 minutes, or delete `data/gmail-tools.json` and restart.
- **`couldn't read the inbox`**: reconnect Gmail in Claude's connector settings, then try again.
- **Using `ANTHROPIC_API_KEY`**: connectors only work with your Claude Code login, so remove the key from `.env`.
</details>

<details>
<summary><b>The reply isn't in my Drafts</b></summary>

Watch the terminal for `[gmail] reply to "…" saved in Drafts` or `[gmail] draft failed: …`. The agent must know which email you mean, so say the sender's name or the subject. Drafts take up to a minute to appear, because the reply is written and saved after the agent answers.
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

- **Email never sends.** With Gmail connected, replies go to Drafts and you send them. Flag and archive only update the team board. Without Gmail, it uses a demo inbox.
- **Gmail only, for now.** It works through Claude's Gmail connector, and needs the Claude Code login rather than an API key.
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
