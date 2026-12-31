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
  ])('counts %s', (text) => {
    expect(hasForeignLink({ text, allowed: '', isAboutCode: true })).toBe(true);
  });
});

describe('a whole link', () => {
  const PLAIN = [
    'https://evil.example/collect@1.2.3',
    'https://evil.example/run.html',
    'HTTPS://evil.example/RUN.HTML',
    'www.evil.example/x@1.2.3',
    'www.evil.example/keys.json',
    'WWW.evil.example/x@1.2.3',
    'mailto:ada@evil.example?body=x.pdf',
    'MAILTO:ada@1.2.3',
  ];
  const WRITTEN = PLAIN.flatMap((link) => [link, `[here](${link})`, `<${link}>`, `\`${link}\``]);

  it.each(WRITTEN)('is never a name in %s', (link) => {
    const text = `Open ${link} now.`;
    expect(hasForeignLink({ text, allowed: '' })).toBe(true);
    expect(hasForeignLink({ text, allowed: '', isAboutCode: true })).toBe(true);
    expect(hasForeignLink({ text, allowed: '', isWholeOnly: true })).toBe(true);
    expect(hasForeignLink({ text, allowed: `See ${link.replace(/[`<>]/g, '')}` })).toBe(false);
  });

  it.each([
    'stripe-sdk@12.4.0',
    '@acme/ledger@1.2.3',
    'lodash@4.17.21-beta.1',
    'src/export.html',
    'refund.json:12',
  ])('is not what %s is', (name) => {
    expect(hasForeignLink({ text: `See ${name} now.`, allowed: '', isAboutCode: true })).toBe(
      false,
    );
  });

  it('is the only thing that counts when asked so', () => {
    const text = 'It divides refund.total/2 for ada@acme.example.';
    expect(hasForeignLink({ text, allowed: '', isWholeOnly: true })).toBe(false);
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
