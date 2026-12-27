// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseSummaryDocument } from '@goodboy/core/context';
import { stateLineOf } from './stateLineOf';

const lineOf = (text: string): string | null =>
  stateLineOf({ document: parseSummaryDocument({ text }) });

describe('the line of an older summary', () => {
  it('is the first line of the State, in plain text', () => {
    expect(
      lineOf(
        '#### Learned\n- Retries fire\n\n#### State\n- The `check` is **live**\n  - in tests\n- More',
      ),
    ).toBe('The check is live');
  });

  it('says what is done before what is blocked', () => {
    expect(lineOf('#### State\n- Blocked: the flag is off\n- The check is live')).toBe(
      'The check is live',
    );
  });

  it('says the block without its label when there is nothing else', () => {
    expect(lineOf('#### State\n- Blocked: the flag is off')).toBe('the flag is off');
  });

  it('is nothing without a State', () => {
    expect(lineOf('')).toBeNull();
    expect(lineOf('#### Next\n- Ship it')).toBeNull();
  });
});
