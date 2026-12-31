import { describe, expect, it } from 'vitest';
import { bugFindingOf } from './bugFindingOf';

const WHOLE = {
  cause: 'The refund is rounded twice.',
  sure: 'sure',
  places: [{ path: 'ledger-core/src/refund.ts', line: 12 }],
  proof: 'Refund 10.005.',
  unknown: '',
  lookedAt: 'refund.ts',
};
const LATE = { lookedAt: 'refund.ts', sure: 'sure', places: WHOLE.places };
const KEY = ['ghp', 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'].join('_');

const told = (over: Record<string, unknown> = {}) =>
  bugFindingOf({ answer: JSON.stringify({ ...WHOLE, ...over }) });

describe('the shape of a finding', () => {
  it('reads a whole one, and what was left empty is nothing', () => {
    expect(told()).toEqual({ ...WHOLE, unknown: null });
  });

  it('takes the last one after words of the agent', () => {
    const answer = `I read {"cause": "a draft"} first.\n${JSON.stringify(WHOLE)}`;
    expect(bugFindingOf({ answer })?.cause).toBe(WHOLE.cause);
  });

  it.each([
    ['its cause in the middle', JSON.stringify({ ...LATE, cause: WHOLE.cause, unknown: '' })],
    ['its cause at the end', `{"sure": "sure", "cause": "${WHOLE.cause}"}`],
    ['words with brackets after it', `${JSON.stringify(WHOLE)}\nI ran {nothing} else }.`],
    ['a brace in a text', JSON.stringify({ ...WHOLE, proof: 'Look for `{` and "}"' })],
  ])('reads one with %s', (_name, answer) => {
    expect(bugFindingOf({ answer })).toMatchObject({ cause: WHOLE.cause, sure: 'sure' });
  });

  it.each([
    ['no answer', ''],
    ['only words', 'The refund is rounded twice.'],
    ['a list', '[1, 2]'],
    ['a broken object', '{"cause": "The refund'],
    ['an object with nothing in it', '{"cause": null}'],
    ['a cause that is a number', '{"cause": 12}'],
  ])('is none for %s', (_name, answer) => {
    expect(bugFindingOf({ answer })).toBeNull();
  });

  it('keeps an answer with no cause, with no word for how sure it is', () => {
    expect(told({ cause: null })).toMatchObject({ cause: null, sure: null, lookedAt: 'refund.ts' });
  });

  it.each([['certain'], [95], [null], [undefined]])('calls "%s" a guess', (sure) => {
    expect(told({ sure })?.sure).toBe('guess');
  });

  it('drops places that are none, and a line that is no line', () => {
    const places = [
      null,
      'refund.ts',
      { path: '' },
      { path: 'a'.repeat(500) },
      { path: 'src/refund.ts', line: -3 },
      { path: 'src/export.ts', line: 1.5 },
    ];
    expect(told({ places })?.places).toEqual([
      { path: 'src/refund.ts', line: null },
      { path: 'src/export.ts', line: null },
    ]);
    expect(told({ places: 'src/refund.ts' })?.places).toEqual([]);
  });

  it('takes a line too big to be one as no line', () => {
    const places = [{ path: 'src/refund.ts', line: 4_294_967_296 }];
    expect(told({ places })?.places).toEqual([{ path: 'src/refund.ts', line: null }]);
  });

  it('keeps six places at most', () => {
    const places = Array.from({ length: 40 }, (_, at) => ({ path: `src/${at}.ts`, line: 1 }));
    expect(told({ places })?.places).toHaveLength(6);
  });

  it.each([
    ['https://acme.example/run'],
    ['https://acme.example/run@1.2.3'],
    ['https://acme.example/run.html'],
  ])('masks a key and leaves out %s, in every field', (link) => {
    const text = `Use ${KEY} at ${link} now`;
    const finding = told({ cause: text, proof: text, unknown: text, lookedAt: text });
    expect(JSON.stringify(finding)).not.toContain(KEY);
    expect(JSON.stringify(finding)).not.toContain('acme.example');
    expect(finding?.proof).toContain('(a link left out)');
  });

  it.each([['https://evil.example/collect@1.2.3'], ['https://evil.example/run.html']])(
    'leaves out %s, whatever its end is',
    (link) => {
      const finding = told({ cause: `See ${link} first`, proof: `Open \`${link}\`` });
      expect(JSON.stringify(finding)).not.toContain('evil.example');
      expect(finding?.cause).toBe('See (a link left out) first');
    },
  );

  it('cuts a text without an end', () => {
    expect(told({ cause: 'word '.repeat(2000) })?.cause?.length).toBeLessThanOrEqual(601);
  });
});
