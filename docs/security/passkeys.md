# Passkeys made in a tab

> **Read this when** you change how a browser tab makes, keeps or uses a
> passkey, and need what must stay true. **Not for** the steps of a request, its
> pace and its bars ([host.md](../browser/host.md#passkeys)).

On macOS Goodboy is the authenticator: a browser tab can make and use passkeys,
and they work on this Mac only. Nothing is synced.

## The key

- The private key is made in the Secure Enclave with an access control that asks
  for a touch or a password on every use (`platform/passkey_enclave.rs`). It
  never leaves the chip, and no code of ours can sign without the person.
- **What this can't stop**: another program running as the same Mac user can
  read the key blobs and ask the chip to use one under its own name and with its
  own words in the system prompt. So a person should read what a prompt says
  before they touch. It still needs the touch or the password, and the site is
  inside the signed bytes, so a key cannot be used for another site.
- One file in the app's state folder holds the credential id, the site, the
  account name and user handle the site gave, the date and the key blob that
  only this chip can use (`browser/passkey_store.rs`). It is readable by the Mac
  user only and written atomically under a file lock. Every workspace reads the
  same file.
- Removing a passkey in the site data panel deletes the blob, which leaves the
  chip key unusable.

## Who can ask

- The origin and the frame of a request come from WebKit's own frame record,
  never from the page's message (`platform/passkey_handler.rs`). Only the main
  frame of an `https` page is answered.
- The site name must be the page's host or a registrable parent of it by the
  public suffix list macOS ships, read with no network call
  (`browser/passkey_rp.rs`, `platform/public_suffix.rs`).
- A request is answered only for the tab on screen in the window in front, and
  one at a time (`browser/passkey_desk.rs`).
- In a tab lent to an agent it is answered only while the tab is on another site
  or at a sign in, when no agent can read or press there. As soon as the agent
  can use the tab again an open prompt ends with no answer and the next request
  is refused.

## What a page must not learn

A page must not find out which passkeys this Mac holds without a touch. So a
match and a miss look the same from the page: a request nothing can answer is
held for a short random wait, every request that waits shows a bar of one
height, the bar goes with the answer, and the pace after a cancelled prompt is
the same for both. [host.md](../browser/host.md#passkeys) has each rule and its
times.

## The doors

- The commands that choose, ask again, list and remove are registered for the
  app window only and refuse a `browse-` caller. No bridge verb and no agent
  tool names a passkey, pinned by a test in `browser/tests/passkey_tests.rs`.
- The offer to add a passkey at Google reads the address of the tab alone, reads
  and presses nothing on the page, and opens Google's own passkey page only when
  the person presses Add passkey (`browser/passkey_offer.rs`).
- The account name a site sends is cut to 64 characters and loses its control
  characters before it is stored or shown. Log lines hold a reason code, never a
  key, a credential id, an account or page text.

Tests: `browser::passkey_ceremony::tests`, `browser::passkey_rp::tests` and
`browser::passkey_store::tests` pin the bytes, the site rule and the file.
