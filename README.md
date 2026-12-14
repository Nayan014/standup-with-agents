<div align="center">

# Standup with Agents

**Your daily morning standup, with a team of AI agents.**

Join a video call, speak naturally, and four Claude-powered teammates reply out loud with live captions. They share what they know, ask each other questions, and keep working after the call.

[![License: MIT](https://img.shields.io/badge/License-MIT-d97757.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-success)
![Runs on Claude Code](https://img.shields.io/badge/runs%20on-Claude%20Code-d97757)

[Quick start](#-quick-start) · [Connect email](#-connect-your-real-inbox) · [How to use it](#-how-to-use-it) · [How it works](#-how-it-works) · [Customize](#-make-it-yours) · [Troubleshooting](#-troubleshooting)

</div>

---

## ✨ Meet the team

| | Teammate | What it does |
|---|---|---|
| ✉️ | **Email** | Gives you the inbox headline, drafts replies and flags what matters. Starts on a demo inbox; [connect your real inbox](#-connect-your-real-inbox) and it reads your mail and saves replies to your Drafts. |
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

## 📬 Connect your real inbox

Out of the box, the Email agent works on a demo inbox. Connect your own mailbox and it starts working on your real email:

- ✅ **Reads** your recent emails (last 3 days, newest 8) and briefs you on the call.
- ✅ **Writes replies** when you tell it how, and **saves them in your Drafts folder**.
- 🚫 **Never sends, deletes or moves** anything, and doesn't mark emails as read. You open Drafts, check the reply, and press Send yourself.

It connects over IMAP with an **app password**: a separate password just for this app that you can revoke anytime. Your password stays in a local `.env` file and is only sent to your own mail provider.

### Step 1: Create an app password

<details open>
<summary><b>Gmail</b></summary>

1. Turn on **2-Step Verification**: [myaccount.google.com/security](https://myaccount.google.com/security).
2. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Type a name, for example `Standup with Agents`, and click **Create**.
4. Copy the 16-letter password that appears. You won't see it again.

Google Workspace accounts: your admin must allow app passwords.
</details>

<details>
<summary><b>Yahoo Mail</b></summary>

1. Go to **Account info → Account security**.
2. Click **Generate app password** (or **Manage app passwords**), name it, and copy the password.
</details>

<details>
<summary><b>iCloud Mail</b></summary>

1. Sign in at [account.apple.com](https://account.apple.com). Two-factor authentication must be on.
2. Under **Sign-In and Security**, choose **App-Specific Passwords**, create one, and copy it.
</details>

<details>
<summary><b>Other providers (Zoho, Fastmail, AOL, GMX, your own domain…)</b></summary>

Any mailbox with **IMAP** and **app passwords** works. Find your provider's IMAP server name in its help pages, for example `imap.yourprovider.com`, and add it as `MAIL_IMAP_HOST` in step 2.

**Outlook.com, Hotmail and Microsoft 365** mostly no longer allow app passwords for IMAP (they require Microsoft sign-in), so they aren't supported yet.
</details>

### Step 2: Add it to `.env`

Copy the example file:

```bash
cp .env.example .env
```

Open `.env` and fill in these two lines (remove the `#` in front):

```bash
MAIL_USER=you@gmail.com
MAIL_APP_PASSWORD=abcd efgh ijkl mnop
```

Gmail, Yahoo, iCloud, Zoho, Fastmail, AOL and GMX addresses are detected automatically. For anything else, also add `MAIL_IMAP_HOST=imap.yourprovider.com`.

> 🔒 `.env` is in `.gitignore`, so it's never pushed to GitHub. Don't paste your app password anywhere else.

### Step 3: Test the connection

```bash
npm run check-mail
```

You should see `Connected.` and a list of your recent emails. If not, see [Troubleshooting](#-troubleshooting).

### Step 4: Start the standup

```bash
npm start
```

The terminal shows `Inbox: you@gmail.com (read + save drafts, never sends)`, and the join screen says **Inbox connected**. Now try:

- *"Email, anything important?"* The agent briefs you on your real inbox.
- *"Reply to Priya, say thanks and that Friday works."* The agent confirms, and a few seconds later the reply is in your **Drafts** folder.

The inbox refreshes every 5 minutes and whenever you join a call. To disconnect, remove the two lines from `.env` and restart. To revoke access completely, delete the app password in your account settings.

> ℹ️ **Privacy:** the subject, sender and the first few lines of each recent email are shared with Claude (through your own Claude account) so the agent can brief you. Don't connect an inbox you aren't allowed to share with an AI service, such as a work mailbox your company restricts.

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
| `mailCheckMinutes` | `5` | How often a connected inbox is checked. |
| `mailMaxEmails` | `8` | How many recent emails the Email agent sees. |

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
│   ├── mail.js          real inbox over IMAP: read + save drafts
│   ├── check-mail.js    npm run check-mail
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
| Connect a real inbox | Follow [Connect your real inbox](#-connect-your-real-inbox). The mail code is in [`server/mail.js`](server/mail.js). |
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
<summary><b>Inbox won't connect</b></summary>

Run `npm run check-mail` and read the message:
- **`login failed`**: use an app password, not your normal password. Check `MAIL_USER` is your full email address. For Gmail, 2-Step Verification must be on.
- **`Don't know the IMAP server`**: add `MAIL_IMAP_HOST` to `.env`.
- **`timed out`**: check your internet connection, or a firewall blocking port 993.
- **Outlook / Hotmail / Microsoft 365**: not supported yet (no app passwords for IMAP).
</details>

<details>
<summary><b>The reply isn't in my Drafts</b></summary>

Watch the terminal for `[mail] reply to "…" saved in …` or `[mail] draft failed: …`. The agent must know which email you mean, so say the sender's name or the subject. Drafts take a few seconds to appear, because the reply is written after the agent answers.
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

- **Email never sends.** With a real inbox, replies go to Drafts and you send them; flag and archive only update the team board. Without one, it uses a demo inbox.
- **No Outlook / Microsoft 365 yet.** Those need Microsoft sign-in instead of app passwords.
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
