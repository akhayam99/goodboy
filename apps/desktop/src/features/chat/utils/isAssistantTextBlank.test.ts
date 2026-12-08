import { describe, expect, it } from 'vitest';
import { isAssistantTextBlank } from './isAssistantTextBlank';

describe('isAssistantTextBlank', () => {
  it('calls empty and whitespace text blank', () => {
    expect(isAssistantTextBlank({ text: '' })).toBe(true);
    expect(isAssistantTextBlank({ text: ' \n\t ' })).toBe(true);
  });

  it('calls text that is only a control marker blank', () => {
    expect(isAssistantTextBlank({ text: '[unsummarized step output, excerpt]' })).toBe(true);
    expect(isAssistantTextBlank({ text: '<<ctx-question id="q1">>' })).toBe(true);
  });

  it('keeps text a person can read', () => {
    expect(isAssistantTextBlank({ text: 'Rounded the totals in ledger-core.' })).toBe(false);
    expect(
      isAssistantTextBlank({ text: '[unsummarized step output, excerpt] Rounded the totals.' }),
    ).toBe(false);
  });

  it('keeps text that draws a chip the reader can open', () => {
    expect(
      isAssistantTextBlank({
        text: '<<handoff kind=reviewer reason="check the Harborline export">>',
      }),
    ).toBe(false);
  });
});
