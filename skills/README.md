# Skills: how the team talks

Each agent's personality and reply rules live here as plain Markdown, so you can change how they talk without touching code.

| File | Used by |
|---|---|
| `team.md` | Every agent. How to sound like a real teammate on a call. |
| `email.md` | Email |
| `researcher.md` | Researcher |
| `editor.md` | Editor |
| `strategist.md` | Strategist |

- `{{host}}` is replaced with your name from `config.json`.
- Restart the server (`npm start`) after editing, so the agents pick up the change.
- Keep the examples. Agents copy the length and tone of examples more than they follow rules.
- The hidden command tags (`[[ACTION …]]`, `[[ASK …]]`) are added by the code, so you can't break them from here.
