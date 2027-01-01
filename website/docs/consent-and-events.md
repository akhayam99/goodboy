# Cookie consent and events

> **Read this when** you change the consent card, what loads before or after a
> choice, or an event the site sends. **Not for** the app, which sends none
> ([SECURITY.md](../../SECURITY.md)).

A change to what the site collects changes `/privacy` and `/cookies` in the same
commit.

## Cookie consent

- **The card.** The consent card is `vanilla-cookieconsent` (MIT, pinned in
  `website/package.json`), bundled into the site and loaded by
  `website/src/lib/consent/loadConsent.ts` when the browser is idle, so it never
  delays the first paint and no consent script comes from a CDN.
  `website/src/lib/consent/CONSENT_CONFIG.ts` holds its English text, the
  `goodboy_consent` cookie (180 days) and two categories: necessary, read only,
  and `analytics`, the Measurement choice. The card sits at the bottom left, and
  `website/src/styles/consent.css` maps the library's variables onto the site
  tokens, so it matches the page. Up to 640 px wide the card is a bar at the
  bottom edge with its three choices in one row, so the first button of the hero
  stays visible. Its title stays for screen readers, and the line that says
  nothing loads before you accept shows on wider screens only.
- **Denied first.** Consent Mode defaults to denied in the first script of
  `head.html`, with one `wait_for_update`. Nothing from Google loads before
  consent: the Tag Manager loader in `head.html` runs only when
  `reportPreference` (called by the library's `onConsent` and `onChange`) hands
  it `{ isMeasurementGranted: true }`, for a new acceptance and for a returning
  visitor whose choice is stored.
- **After a yes.** It pushes
  `gtag('consent', 'update', { analytics_storage: 'granted' })` first, then
  starts `gtm.js` when the browser is idle.
- **After a no, or no answer.** A refusal and a visitor who has not answered
  load nothing from Google, and the head carries no `noscript` frame, since a
  visitor without JavaScript cannot answer the banner.
- **After a change of mind.** A visitor who withdraws in the preferences panel
  sets `analytics_storage` back to denied and
  `window.goodboyConsent.isMeasurementGranted` to false, the library clears the
  `_ga` cookies, and when Tag Manager was already requested the page reloads
  once, so the tag is gone. The reload cannot loop: a fresh page has no tag, so
  it never reloads again.
- **The order in the head.** The loader installs `onPreference` in the head,
  before the module script that starts the library. `check-seo` fails a Google
  script, frame or image in the static HTML, a repeated Tag Manager id, a
  Consent Mode default that comes after it, and a module script that comes
  before the Consent Mode default or before the preference handler.
- **Change it later.** The footer's Cookie settings link carries
  `data-cc="show-preferencesModal"`, which opens the preferences panel and,
  without JavaScript, goes to `/cookies`.
- **The policies.** The policies are our own pages, `/privacy` and `/cookies`,
  written in `website/src/pages/content/legal/` and registered in
  `STATIC_PAGES.ts` and `CONTENT_PAGES.tsx`; the controller line is
  `SITE.controller`. A change to what the site collects changes those two pages
  in the same commit.

## Tracking events

- **The events.** Four actions carry an event, and no link text, class or menu
  is read. The spec is `website/src/lib/trackEvents.json`: `download_click`
  (`platform`, `package`, `cta_location`, `app_version`), `star_click` and
  `demo_click` (`cta_location`) and `copy_install_command` (`install_method`).
- **In the markup.** A component declares its action with `trackAttributes` from
  `website/src/lib/trackAttributes.ts`, which writes `data-track` and one
  `data-track-<parameter>` attribute per parameter, and `downloadTrack` writes
  the download set.
- **The listener.** One click listener on the document, started by
  `website/src/lib/mountRoot.tsx` for every page entry
  (`website/src/lib/startTracking.ts`), reads the attributes with
  `readTrackEvent` and pushes the entry `dataLayerEntry` builds: the event,
  every parameter of the spec set to `undefined`, then the event's own values.
- **Why every key is reset.** Tag Manager keeps `dataLayer` keys from one push
  to the next, so without the reset a download's `platform` would ride along on
  the next `copy_install_command`.
- **Only after a yes.** It pushes nothing, and queues nothing, unless
  `window.goodboyConsent.isMeasurementGranted` is true (Cookie consent above).
- **Outside the spec.** An event or value outside the spec is dropped, and
  `check-seo` fails the build on a `data-track` outside it and on a
  `data-download` or `data-star` link without one.

## Tag Manager

- **Two tags.** The Tag Manager container (`GTM-5NM3VX7Q`) mirrors the spec with
  two tags. The Google tag loads Google Analytics on every page. One Google
  Analytics event tag fires on one custom event trigger whose regex lists the
  four event names, sends the `dataLayer` event name as the Google Analytics
  event name, and maps each spec parameter through its own Data Layer Variable
  (`DLV - <parameter>`).
- **Dimensions.** Google Analytics holds one event scoped custom dimension per
  parameter, and `download_click` is the key event.
- **A new event.** A new event is a line in the spec, a `data-track` in the
  markup and its name in the trigger regex. A new parameter is also a Data Layer
  Variable, a row in the event tag and a custom dimension.
- **What it never reads.** The container reads no link text, class or URL.
- **`page_type`.** Every page also pushes one `page_type` value to the local
  `dataLayer` as its page is built (`website/src/prerender/pageTypeScript.ts`,
  placed in the head by `pageHead` after the consent defaults and before Tag
  Manager can load). The value is the page kind of
  `website/src/prerender/PageMeta.ts` in snake_case, made by `pageType`: `home`,
  `features`, `guide`, `docs_index`, `doc`, `changelog_index`, `release`,
  `legal` or `not_found`. The push only fills a local array, so it sends nothing
  and sets no cookie before consent. `page_type` is not a spec parameter, so the
  click entry reset in `dataLayerEntry` never clears it. The Google tag sets
  `content_group` from a Data Layer Variable of `page_type`.
