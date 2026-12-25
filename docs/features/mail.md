# Mail

The mail that needs you, apart from the rest. Goodboy never sends, moves, flags or deletes a mail.

### What needs you

Mail sorts the last 30 days into what waits for you, what is worth a glance and what can wait.

**For you** holds a question, a review or a bill that waits for you. Each row says who wrote, what about, and the one job it calls for. A deadline written in the mail shows beside the subject. **Done** takes a row away, and **Undo** brings it back.

**Good to know** holds cards with the fact in large type, such as a parcel, a payment or a meeting. **Clear all** finishes them.

**Put away** holds newsletters, receipts, notices and what you are waiting for, each in one closed group. **Hide from Mail** hides a group, and you can show it again. You can also hide a sender.

Zones two and three fold from their title, and Goodboy remembers it. The search button filters the list by sender and subject.

### Reading a mail

A mail opens beside the group it came from, as plain text, with attachments listed and never opened.

A link shows as text with its real host beside it, and opens only after you confirm. A mail with a code or a sign-in link stays closed, and its subject stays hidden. A mail that imitates someone you write to stays closed until you press **Show text**, and its links stay off.

**Done** and **Later** sit above the mail. **Later** brings it back tomorrow at 9:00. The panel at the bottom offers the one job of the row.

With the keys, J and K move, Enter opens, E marks done and Esc goes back.

### Check sender

Check sender says who signed a mail, how old the domain is and where its links go.

It runs only when you press it. It answers with **This is** a company when the signature and a certified logo agree, **Nothing looks wrong**, or **This is not** who it says. An answer it cannot find reads as unknown, never as good. A warning row on the page points at a mail that imitates someone.

### Connect a mailbox

Connect a mailbox with its address and an app password, over IMAP.

The page says where to make an app password for Google and Apple. The server name fills itself for Gmail and iCloud addresses. Microsoft accounts and work Google accounts cannot connect this way yet. Choose which mailboxes each workspace shows on the **Mail** tab of Accounts. **Disconnect** removes one, and **Erase mail data** removes all of them with your marks.

## Under the hood

- **What needs you**: the view comes from `mailViewOf` in `apps/desktop/src/features/mail/view/mailViewOf.ts`, and the page from `apps/desktop/src/features/mail/components/MailPage/index.tsx`. `loadMail` reads 30 days. Marks and hides live in the database, the mail itself only in memory.
- **Reading a mail**: links go through `apps/desktop/src/features/mail/components/MailReader/MailProseLink.tsx` and `requestOpenLink`. A private mail never draws its text (`MailReaderPane.tsx`).
- **Check sender**: `senderCheckOf` in `apps/desktop/src/features/mail/view/senderCheckOf.ts`. The logo is asked only for a verified mail (`useSenderLogo`), the domain age only on the press (`useSenderCheck`).
- **Connect a mailbox**: `apps/desktop/src/features/mail/components/MailConnect/MailConnectForm.tsx`. The password goes to the system password store and is never kept by the page.
