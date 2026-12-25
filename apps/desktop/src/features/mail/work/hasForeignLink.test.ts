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
