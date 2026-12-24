// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { browserActFailureText } from './browserActFailureText';

describe('the words of a refused act or answer', () => {
  it('says an answer came too late and that nothing was pressed', () => {
    expect(browserActFailureText({ error: { kind: 'refused', message: 'ask_gone' } })).toBe(
      'That question is already gone. Nothing was pressed.',
    );
  });

  it('says the tab cannot be used to click and type', () => {
    expect(browserActFailureText({ error: { kind: 'refused', message: 'act_unsupported' } })).toBe(
      "This tab can't be used to click and type.",
    );
  });

  it('reuses the words of a tab that went away', () => {
    expect(browserActFailureText({ error: { kind: 'refused', message: 'tab-gone' } })).toBe(
      'This tab closed. Open the page again.',
    );
  });

  it('falls back to a plain line for a reason it does not know', () => {
    expect(browserActFailureText({ error: { kind: 'refused', message: 'something-new' } })).toBe(
      "Couldn't do that. Try again.",
    );
  });
});
