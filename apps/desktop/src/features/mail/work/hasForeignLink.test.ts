// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hasForeignLink } from './hasForeignLink';
import { mailDraftRefsOf } from './mailDraftRefsOf';

describe('hasForeignLink', () => {
  it.each([
    'See acme.example for the form.',
    'Write to nora@nörthwind.example today.',
    'Open пример.рф now.',
    'Look at www.acme.example',
    'https://acme.example/x',
    'https://acme.example/run.html',
    'HTTPS://acme.example/run.JSON',
    'www.acme.example/form.pdf',
  ])('counts %s', (text) => {
    expect(hasForeignLink({ text, allowed: '' })).toBe(true);
  });

  it.each(['The fix is in remoteHost.ts and package.json, e.g. today.', 'Version 1.2.3 is out.'])(
    'leaves %s',
    (text) => {
      expect(hasForeignLink({ text, allowed: '' })).toBe(false);
    },
  );

  it('allows what the facts hold', () => {
    expect(
      hasForeignLink({ text: 'See acme.example', allowed: 'From the check: acme.example' }),
    ).toBe(false);
  });
});

describe('hasForeignLink in an account about code', () => {
  it.each([
    'Look at loader.py, settle.rs and refund.total.',
    'It breaks in src/ledger/loader.py:12 or Refund.total_cents.',
    'The code calls next.js/server/token and api.v2/refund.ts.',
    'It breaks in ledger-core/acme.billing/refund.rs:142.',
    'It breaks in /srv/acme.billing/refund.',
    'Since ledger-core@2.14.0 or @acme/ledger@3.1.0-rc.2 it breaks.',
  ])('leaves %s', (text) => {
    expect(hasForeignLink({ text, allowed: '', isAboutCode: true })).toBe(false);
  });

  it.each([
    'Open evil.example/run now.',
    'Open evil.example:8080/run now.',
    'Open evil.example?run=1 now.',
    'Open evil.example/refund.ts:142 now.',
    'Open //evil.example/run now.',
    'Open https:/evil.example/run now.',
    'Open evil.example/acme.billing/run now.',
    'Open https://ledger-core/evil.example/run now.',
    'Write to ledger-core/audit@evil.example.',
    'Look at www.evil.example',
    'https://evil.example',
    'Write to audit@evil.example.',
    'Open https://evil.example/run@1.2.3 now.',
    'Open www.evil.example/run@1.2.3 now.',
    'Open mailto:run@1.2.3 now.',
    'Open [here](https://evil.example/run@1.2.3) now.',
    'Open https://evil.example/run.html now.',
    'Open https://evil.example/refund.ts now.',
  ])('counts %s', (text) => {
    expect(hasForeignLink({ text, allowed: '', isAboutCode: true })).toBe(true);
  });
});

describe('mailDraftRefsOf', () => {
  const refs = Array.from({ length: 80 }, (_, index) => `<${index}@acme.example>`);

  it('keeps the first and the last 49', () => {
    const kept = mailDraftRefsOf({ refs });

    expect(kept).toHaveLength(50);
    expect(kept[0]).toBe(refs[0]);
    expect(kept.slice(1)).toEqual(refs.slice(-49));
  });

  it('keeps a short list whole', () => {
    expect(mailDraftRefsOf({ refs: refs.slice(0, 50) })).toHaveLength(50);
  });
});
