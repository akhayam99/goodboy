import { describe, expect, it } from 'vitest';
import type { ModelFailureKind } from '../../../shared/speechModel/transcribeTypes';
import { aReplyVoice } from '../testing/aReplyVoice';
import { replyVoiceRowOf } from './replyVoiceRowOf';

const READS = 'Goodboy reads aloud the answers to what you say.';

describe('replyVoiceRowOf', () => {
  it('draws no row when no voice can be offered', () => {
    expect(replyVoiceRowOf({ voices: [], isOn: true })).toBeNull();
  });

  it('says the size the app read before the first download', () => {
    const voices = [aReplyVoice({ language: 'it' }), aReplyVoice({ language: 'en' })];

    expect(replyVoiceRowOf({ voices, isOn: false })).toEqual({
      line: `${READS} One download of 872 MB.`,
      isProblem: false,
      action: null,
    });
  });

  it('counts the percent over every voice and offers to cancel', () => {
    const voices = [
      aReplyVoice({ language: 'it', state: 'ready' }),
      aReplyVoice({ language: 'en', state: 'downloading', doneBytes: 100_000_000 }),
    ];

    expect(replyVoiceRowOf({ voices, isOn: true })).toEqual({
      line: 'Downloading the voice, 86% of 872 MB.',
      isProblem: false,
      action: 'cancel',
    });
  });

  it('offers the voice of a language you started to speak later', () => {
    const voices = [
      aReplyVoice({ language: 'it', state: 'ready' }),
      aReplyVoice({ language: 'en', state: 'ready' }),
      aReplyVoice({ language: 'de' }),
    ];

    expect(replyVoiceRowOf({ voices, isOn: true })).toMatchObject({
      line: `${READS} 665 MB left to download.`,
      action: 'download',
    });
  });

  it('offers to remove what is on disk, on or off', () => {
    const voices = [aReplyVoice({ language: 'en', state: 'ready' })];

    expect(replyVoiceRowOf({ voices, isOn: true })?.action).toBe('remove');
    expect(replyVoiceRowOf({ voices, isOn: false })).toMatchObject({
      line: `${READS} 215 MB on disk.`,
      action: 'remove',
    });
  });

  it.each([
    ['low-disk', 'Not enough free space for the voice (215 MB). Free some space, then retry.'],
    ['network', "Couldn't download the voice. Check your connection, then retry."],
    ['checksum', "The voice didn't pass its integrity check. Retry downloads it again."],
    ['corrupt', 'The voice is damaged. Retry downloads it again.'],
    ['disk', "Couldn't save the voice. Check the free space, then retry."],
  ] satisfies ReadonlyArray<readonly [ModelFailureKind, string]>)(
    'says why a download failed with %s and offers to retry',
    (failure, line) => {
      const voices = [aReplyVoice({ language: 'en', state: 'failed', failure })];

      expect(replyVoiceRowOf({ voices, isOn: true })).toEqual({
        line,
        isProblem: true,
        action: 'retry',
      });
    },
  );
});
