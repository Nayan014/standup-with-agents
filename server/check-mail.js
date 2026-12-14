// npm run check-mail: tests your inbox connection without starting the meeting.
import { config } from './config.js';
import { fetchInbox } from './mail.js';

const m = config.mail;
if (!m) {
  console.log('No inbox connected. Add MAIL_USER and MAIL_APP_PASSWORD to .env (see README: "Connect your real inbox").');
  process.exit(1);
}
if (!m.host) {
  console.log(`Don't know the IMAP server for ${m.user}. Add MAIL_IMAP_HOST to .env (your provider's help pages list it).`);
  process.exit(1);
}
console.log(`Connecting to ${m.host}:${m.port} as ${m.user} ...`);
try {
  const mails = await fetchInbox(m, { max: config.mailMaxEmails });
  console.log(`Connected. ${mails.length} email(s) from the last 3 days:\n`);
  for (const x of mails) console.log(`  ${x.unread ? '•' : ' '} ${x.from}: ${x.subject}`);
  console.log('\nThe Email agent will use these. Nothing was marked as read.');
  process.exit(0);
} catch (e) {
  console.log(`Could not connect: ${e.message}`);
  process.exit(1);
}
