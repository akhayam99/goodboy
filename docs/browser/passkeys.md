# Passkeys in a tab

> **Read this when** you change the steps of a passkey request in a tab: who
> answers it, its bars and words, how often a site may ask, or `passkeys.json`.
> **Not for** what must stay true of the key and of who can ask
> ([security/passkeys.md](../security/passkeys.md)), or the list and its Remove
> button ([page-menu.md](page-menu.md#show-site-data)).

WebKit refuses every passkey request of an app without Apple's managed browser
entitlement (`com.apple.developer.web-browser.public-key-credential`), which
Goodboy does not have. So on macOS Goodboy is the authenticator itself: a
passkey made in a tab is a key in the Secure Enclave of this Mac, and a touch
signs with it. A security key or a phone cannot answer.

## How an ask is answered

1. The tab script ([console.md](console.md#the-page-runtime)) carries a wrap
   that every frame runs. It takes `navigator.credentials.create` and `get` when
   they carry `publicKey`, and leaves every other call to the engine. Odd
   options never make it throw: an ask it cannot send falls back to the engine's
   own call.
2. The wrap posts the options to a native reply handler in the page's own world.
   The handler is added just after the view is made, so the first document looks
   for it every 100 ms for two seconds. A panic while a message is read stops in
   the handler, and a thread the system refuses drops the ask: both times the
   page gets its refusal and WebKit sees nothing.
3. Rust reads the frame and the origin from `WKFrameInfo`, never from the
   message. Only the main frame of an `https` page is answered (loopback too in
   a debug build); an inner frame gets `NotAllowedError`, its abort is dropped,
   so it cannot end the ask of the page around it, and its notice shows once per
   document. The RP ID is the host or a registrable suffix of it, by the public
   suffix list macOS ships. With no list, only the host itself passes. The list
   is a private symbol, so at first use it is asked about `com` and
   `example.com`; any other pair of answers counts as no list.
4. The ceremony builds the client data and the authenticator data in Rust: ES256
   only, flags UP and UV (AT on create), never BE or BS, counter 0, packed self
   attestation and one fixed AAGUID.
5. The answer goes back through the reply, and the wrap builds a real
   `PublicKeyCredential` from it.

## The shape a page can inspect

The wrap keeps the shape a page can inspect. It puts `get`, `create` and the
static answers where the engine defines them, with the engine's names and
lengths. The first time it builds a credential it teaches the getters and
methods of the prototypes to answer for its own objects, so a call through the
prototype (`PublicKeyCredential.prototype.toJSON.call(credential)`) works and
any other object still gets the engine's refusal. `getClientCapabilities` keeps
the engine's keys and answers `false` for each, then says what Goodboy really
has: the platform authenticator and `credProps`, only when the Mac can verify
its owner. WebKit's own list claims related origins, PRF, large blob and the
signal methods, none of which Goodboy answers.

## One ask at a time

One ask runs at a time for the whole app; a second gets `NotAllowedError`, and
one refused because another tab waits shows `passkeyAsk` of kind `elsewhere`,
once per waiting ask and until that ask ends. A held miss (below) is the one
exception: it only waits, so an ask from another tab ends it and takes its
place. A system prompt, an account choice and a repeated ask never give way. An
ask is answered only for the tab on screen, in the window in front, and not
while an agent can use the tab (a lend that is not away and not at a sign in).
An abort by the page, a new document, a hidden or closed tab, a lend and the
timeout (30 seconds to 10 minutes, 5 by default) each end the system prompt. A
cancelled touch gives the page its normal `NotAllowedError` and takes the bar
away.

## A site that asks again

A page needs no click to ask, so the host paces it. Every ask that reached a
wait and ended without a credential counts the same, through one function
(`PasskeyDesk::unanswered`): the system prompt, the account choice, the repeated
ask and the held miss, whether the person cancelled or dismissed, the page
aborted, the timeout or the miss wait ended, the tab was hidden, lent, back on
its lent site or reloaded, or the signer failed. A match and a miss leave the
same state behind, so the next ask tells the page nothing.

- For 2 seconds after such an end, an ask from the same site in that tab gets
  `NotAllowedError`. A person who cancelled by mistake and clicks again is past
  that. The first ask refused this way shows a bar after the page has its
  answer, after a match and after a miss alike, so the refusal is never silent.
  It goes by itself after 20 seconds, and it comes once per ended ask
  (`SitePace.is_refusal_told`), so a page cannot keep one up. Its words read
  what the last ask left (`SitePace.missed`), never the credential ids of the
  new one, so a page cannot use the quiet time to try ids.
- After two of them the next ask shows no system prompt and waits for the
  person, for a match and for a miss alike, up to the timeout of the ask. What
  the person sees differs: with a passkey the page can use in Goodboy (one of
  its host or of a parent of it), or for a `create`, `passkeyAsk` is `repeated`
  and the ask goes on with `browser_tab_passkey_ask_again`. With none
  (`holds_one_for`) it is the missing bar, because asking again leads nowhere.
  Dismiss or Skip passkey refuses it and counts again.

The count lives in `passkey_desk.rs`, keyed by the tab and the registrable site
of the page (`registrable_of`: one label under the public suffix, or the host
with no list), because what a page says about a click cannot be trusted. A new
document does not touch it, so a page that reloads itself, or hops to another
host of its site, keeps its count. Three things start it again:

- a sign-in or a new passkey on that site;
- a navigation the person made from the app: the address bar, reload, back,
  forward and a local file (`steered_tab` in `commands.rs`). A page cannot call
  those. A link the person clicks inside the page is not one of them, because
  the host cannot tell it from a script;
- five minutes with no counted end on that site in that tab.

An ask that ends after the person navigated, or after its tab closed, counts for
nobody.

## A passkey Goodboy does not hold

A `get` that no stored passkey can answer shows its notice and holds the answer.
An answer at once would let any page of the site try credential ids, watch which
ones wait, and name the visitor's account with no touch; held, a miss looks to
the page like a match that waits for a touch or a choice. The answer comes when
the person dismisses the notice, the page aborts, a new document loads, another
tab asks or a random wait of 20 to 40 seconds ends, whichever is first. The wait
is short on purpose: an honest site that asked for a passkey Goodboy does not
hold must not hang for the five minute timeout before it offers another way in.

A page can measure its own window, so the bar must not tell a match from a miss
either. Three rules keep that:

- Every `get` that waits has a bar: a touch, a choice, a repeated ask and a
  miss.
- The bar goes with the answer, however the ask ended (`run` in
  `passkey_host.rs`).
- Every passkey bar has one height at one width (`BrowserPasskeyBar`). Longer
  content, such as many accounts, scrolls inside it.

## Creating, and the quiet calls

A create for a user who already has a passkey on that site stores the new key
first and removes the old one after. `excludeCredentials` that match ask for the
touch and then answer `InvalidStateError`. A conditional `get` stays quiet until
the page aborts it, and `isConditionalMediationAvailable` says no.
`isUserVerifyingPlatformAuthenticatorAvailable` says yes only when the Mac has
the chip and a way to verify its owner.

## What the person sees

The tab's facts carry what the person must see, above that tab only
([page-menu.md](page-menu.md#show-site-data)):

- `passkeyAsk` of kind `missing`: the site asked for a passkey Goodboy does not
  hold. With `isWaiting` the page still waits, and the one button, Skip passkey,
  gives it its answer now so it can offer another way in. Without it the ask
  came too soon after a miss and has its answer already, so the button is
  Dismiss (`passkeyLineOf`).
- `passkeyAsk` of kind `unsupported`: the same for a `get` that names only
  security keys or phones.
- `passkeyAsk` of kind `touch`: the system prompt is open for the named site.
  Skip passkey ends it.
- `passkeyAsk` of kind `tooSoon`: an ask came within the 2 quiet seconds after
  one that was not a miss.
- `passkeyAsk` of kind `elsewhere`: another tab, in practice in another window,
  waits for a touch or a choice.
- `passkeyAsk` of kind `choose`: more than one account can sign in. The ask
  waits for `browser_tab_passkey_choose` from the owning window. Each account
  carries the time it was made, so two with the same name can be told apart.
- `passkeyAsk` of kind `repeated`: the site asked again after two asks that
  ended with no credential.
- `isPasskeyBlocked`: Goodboy cannot answer here. The request makes a passkey on
  a security key or a phone, it comes from an inner frame, or the Mac has no
  chip that can verify its owner. The page already has its answer, so the bar
  only closes.

Each change of `passkeyAsk` names the page it was made for (the tab's
`navigation` count), so a late thread never draws on the next page.

No passkey bar offers the user's own browser: a sign-in there never reaches this
tab ([profiles.md](profiles.md)).

Dismiss clears them on the host (`browser_tab_passkey_dismiss`) and ends a
waiting choice, a repeated ask and a held miss, as does a new document load; a
refused dismiss keeps the notice and shows the reason.

## The offer after a skipped passkey

When the person presses Skip passkey on a miss at `accounts.google.com`, the
desk owes an offer to the profile of that tab for 10 minutes. A miss the page
cancels, or one that ends alone, owes nothing. The next page load that proves a
sign-in puts `passkeyOffer` on the facts, and the pane shows "Use Touch ID here
next time." with Add passkey, which sends the same tab to
`myaccount.google.com/signinoptions/passkeys`. Nothing on the page is read or
pressed.

- The proof is the address of a loaded page (`landing_of`): the root and
  `/security` of `myaccount.google.com`, `/mail/` of `mail.google.com` and
  `/drive/` of `drive.google.com`. Signed out, each of these redirects before it
  loads. Any other address, `calendar.google.com` included, proves nothing.
- A tab a page opened never carries the offer, because it may close. The debt
  belongs to the profile, so the tab that stays shows it when it loads such a
  page. A site that signs in with Google is not one, so nothing shows there.
- A new page load drops the offer. Reaching the page that adds passkeys, or a
  passkey made or used on the site, ends it in every window.
- The pane draws it for the shown tab only, never on a lent tab and never beside
  a passkey bar. Dismiss is remembered for the site
  (`goodboy:browser-passkey-offer:v1`).

## Where the keys are kept

The passkeys live in one file, `passkeys.json`, in the app's own state folder,
shared by every workspace of this Mac user. It is written whole to a temporary
file with owner only rights and renamed, under a lock on `passkeys.lock` beside
it, so a development build and the installed app, which share the folder, never
lose each other's key. It holds the credential id, the site, the user handle and
name, the date and the key blob, which only this Mac's chip can use. The name is
the site's text, so it is cut to 64 characters and loses its control and
direction characters before it is stored. A file that does not parse reads as
empty and is set aside under a `passkeys.broken-` name at the next write; a file
of a newer version is never written over. `browser_passkey_list` and
`browser_passkey_remove` are the only other doors, both for the app window. No
bridge verb and no agent door reaches a passkey, and a log line never holds a
key, an id, a user or page text.

## Under the hood

- Passkeys: `browser/passkey.rs` (handler-to-tab map),
  `src-tauri/src/platform/passkey_handler.rs` (native reply handler) and
  `browser/passkey.js`, which `console::tab_script` appends. `host.rs` registers
  the handler after the view is made and forgets it when the tab closes, its
  open is refused late or its window goes (`forget_window`). `passkey_offer.rs`
  knows the pages of the offer. `passkey_host.rs` routes a message,
  `passkey_desk.rs` holds the one ask and the pace of each tab and site,
  `passkey_ceremony.rs` runs create and get over the `Authenticator` and
  `AskHost` traits, `passkey_bytes.rs` builds the bytes, `passkey_rp.rs` the RP
  ID rule, `passkey_store.rs` the file and `passkey_end.rs` the ending.
  `platform/passkey_enclave.rs` makes and uses the key through the Security
  framework and `platform/public_suffix.rs` asks macOS for the suffix list.
- Tests: `passkey_ceremony::tests` checks every answer with a verifier written
  from the spec, over a software signer (`SoftAuthenticator`), and
  `browser::tests::passkey_tests` runs the flow on the mock runtime. The scenes
  start with `browser-pane-passkey`. The reply handler and the touch itself
  cannot run headless: a person tries them before a release.
