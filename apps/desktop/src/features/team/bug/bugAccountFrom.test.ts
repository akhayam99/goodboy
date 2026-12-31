import { describe, expect, it } from 'vitest';
import { bugAccountFrom } from './bugAccountFrom';

const WHOLE = {
  happens: 'A refund loses a cent.',
  expected: 'It keeps it.',
  when: 'Since Monday.',
  repeat: 'Refund 10.005.',
  names: ['roundRefund', 'src/refund.ts', 'roundRefund'],
};
const KEY = ['ghp', 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'].join('_');

describe('the account of a bug', () => {
  it('keeps each name once', () => {
    expect(bugAccountFrom({ told: WHOLE })).toEqual({
      ...WHOLE,
      names: ['roundRefund', 'src/refund.ts'],
    });
  });

  it.each([[null], ['text'], [[]], [{}], [{ ...WHOLE, happens: '' }], [{ ...WHOLE, happens: 4 }]])(
    'is none for %j',
    (told) => {
      expect(bugAccountFrom({ told })).toBeNull();
    },
  );

  it.each([
    ['https://acme.example/run'],
    ['www.acme.example'],
    ['acme.example/run?step=2'],
    ['ada@acme.example'],
    ['ada@10.0.0.12'],
    ['https://evil.example/collect@1.2.3'],
    ['https://evil.example/run.html'],
    ['[here](https://evil.example/x@1.2.3)'],
    ['`WWW.evil.example/keys.json`'],
  ])('takes %s out and goes on', (link) => {
    const told = { ...WHOLE, repeat: `Open ${link} twice`, names: [link, 'refund.ts'] };
    expect(bugAccountFrom({ told })).toEqual({
      ...WHOLE,
      repeat: 'Open (a link left out) twice',
      names: ['refund.ts'],
    });
  });

  it('is none when what goes wrong is only a link', () => {
    const told = { ...WHOLE, happens: 'https://acme.example/run, ada@acme.example' };
    expect(bugAccountFrom({ told })).toBeNull();
  });

  it.each([['ledger-core@2.14.0'], ['@acme/ledger@3.1.0-rc.2'], ['notify-relay@v18.3']])(
    'keeps the version %s',
    (version) => {
      const told = { ...WHOLE, when: `Since ${version}.`, names: [version] };
      expect(bugAccountFrom({ told })).toMatchObject({
        when: `Since ${version}.`,
        names: [version],
      });
    },
  );

  it('masks a key in a sentence and in a name', () => {
    const account = bugAccountFrom({ told: { ...WHOLE, when: `With ${KEY}`, names: [KEY] } });
    expect(JSON.stringify(account)).not.toContain(KEY);
  });

  it('keeps twenty names at most, each of them short', () => {
    const names = Array.from({ length: 60 }, (_, at) => `name${at}${'x'.repeat(300)}`);
    const account = bugAccountFrom({ told: { ...WHOLE, names } });
    expect(account?.names).toHaveLength(20);
    expect(account?.names.every((name) => name.length <= 121)).toBe(true);
  });
});
