import { describe, expect, it } from 'vitest';
import { cleanImportedText } from './cleanImportedText';
import { SESSION_IMPORT_LIMITS } from './sessionImportLimits';

const MAX = SESSION_IMPORT_LIMITS.assistantChars;
const BUDGET_MS = 1_000;

const CASES: ReadonlyArray<readonly [name: string, unit: string]> = [
  ['key headers with no end', '-----BEGIN '],
  ['private keys with no end', '-----BEGIN PRIVATE KEY-----'],
  ['json web token heads', 'eyJaaaaa-'],
  ['secret names', 'KEYTOKENSECRET'],
  ['angle brackets', '<'],
  ['escaped angle brackets', '&lt;\t'],
  ['prefixed key heads', 'sk-ant-'],
  ['spaces', ' x'],
];

describe('cleaning hostile imported text', () => {
  it.each(CASES)('stays quick on %s', (_name, unit) => {
    const text = unit.repeat(Math.ceil(MAX / unit.length));
    const started = performance.now();
    cleanImportedText({ text, maxChars: MAX });
    expect(performance.now() - started).toBeLessThan(BUDGET_MS);
  });
});
