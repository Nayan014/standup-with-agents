// npm run check-mail: checks your Gmail connector without starting the meeting.
import { config } from './config.js';
import * as gmail from './gmail.js';

if (config.apiKey) { console.log('The Gmail connector needs your Claude Code login. Remove ANTHROPIC_API_KEY from .env.'); process.exit(1); }
console.log('Looking for a Gmail connector in your Claude account…');
try {
  const t = await gmail.discover({ fresh: true });
  if (!t.found) {
    console.log(`\nNo Gmail connector found. Connect it:
  1. Open https://claude.ai/settings/connectors
  2. Find Gmail, click Connect, and sign in with Google.
  3. Run npm run check-mail again.`);
    process.exit(1);
  }
  console.log(`Found it. Allowed: ${[...t.read, ...t.draft].map((n) => n.split('__').pop()).join(', ')}`);
  if (t.blocked.length) console.log(`Blocked (never used): ${t.blocked.map((n) => n.split('__').pop()).join(', ')}`);
  if (!t.draft.length) console.log("Note: this connector can't create drafts, so the Email agent can read but not save replies.");
  console.log('\nReading your inbox (takes ~20-40 s)…');
  const mails = await gmail.fetchInbox({ max: config.mailMaxEmails });
  console.log(`Connected. ${mails.length} email(s) from the last 3 days:\n`);
  for (const x of mails) console.log(`  ${x.unread ? '•' : ' '} ${x.from}: ${x.subject}`);
  console.log('\nThe Email agent will use these. Nothing in your mailbox was changed.');
  process.exit(0);
} catch (e) {
  console.log(`Could not reach Gmail: ${e.message.split('\n')[0]}`);
  process.exit(1);
}
