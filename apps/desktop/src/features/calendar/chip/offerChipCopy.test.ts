import { describe, expect, it } from 'vitest';
import { START_TRANSCRIBING_COPY } from '../../meetings/copy/startTranscribingCopy';
import { OFFER_CHIP_COPY } from './offerChipCopy';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

const NO_CONTRACTION =
  /\b(?:could not|cannot|do not|does not|is not|are not|will not|have not|Try again)\b/;
const DASHES = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);

describe('the offer chip copy', () => {
  it('speaks as Goodboy, with contractions, no dash and no AI', () => {
    for (const text of Object.values(OFFER_CHIP_COPY)) {
      expect(text).not.toMatch(NO_CONTRACTION);
      expect(text).not.toMatch(DASHES);
      expect(text).not.toMatch(/\bAI\b/);
    }
    expect(OFFER_CHIP_COPY.titleStart).toBe('I hear a call in');
    expect(OFFER_CHIP_COPY.notOnCalendarLine).toBe("It's not on your calendar.");
  });

  it('keeps Not now to the offer and Cancel to the notice, and never offers a start without the notice', () => {
    expect(OFFER_CHIP_COPY.notNowLabel).toBe('Not now');
    expect(START_TRANSCRIBING_COPY.cancelLabel).toBe('Cancel');
    expect(TRANSCRIBE_CHIP_COPY.transcribeLabel).toBe('Transcribe this call');
    expect(Object.values(TRANSCRIBE_CHIP_COPY)).not.toContain('Not now');
    for (const text of Object.values(START_TRANSCRIBING_COPY)) {
      expect(text).not.toMatch(/\bNot now\b/);
    }
  });
});
