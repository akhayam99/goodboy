import { describe, expect, it } from 'vitest';
import type { ModelFailureKind } from '../../../shared/speechModel/transcribeTypes';
import { aReplyVoice } from '../testing/aReplyVoice';
import { replyVoiceRowOf } from './replyVoiceRowOf';

const READS = 'Reads aloud the answers to what you say.';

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

  it('names the voice on its way, its own percent and the ones after it', () => {
    const voices = [
      aReplyVoice({ language: 'it', state: 'ready' }),
      aReplyVoice({ language: 'en', state: 'downloading', doneBytes: 100_000_000 }),
      aReplyVoice({ language: 'de', state: 'queued' }),
    ];

    expect(replyVoiceRowOf({ voices, isOn: true })).toEqual({
      line: 'Downloading the English voice, 44% of 215 MB. Next: German.',
      isProblem: false,
      action: 'cancel',
    });
    expect(replyVoiceRowOf({ voices: voices.slice(0, 2), isOn: true })?.line).toBe(
      'Downloading the English voice, 44% of 215 MB.',
    );
  });

  it('can be cancelled while it checks a voice', () => {
    const voices = [
      aReplyVoice({ language: 'it', state: 'verifying' }),
      aReplyVoice({ language: 'en', state: 'queued' }),
    ];

    expect(replyVoiceRowOf({ voices, isOn: true })).toEqual({
      line: 'Checking the Italian voice. Next: English.',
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

  it('says the space every missing voice needs together', () => {
    const voices = [
      aReplyVoice({ language: 'it', state: 'failed', failure: 'low-disk' }),
      aReplyVoice({ language: 'en', state: 'failed', failure: 'low-disk' }),
    ];

    expect(replyVoiceRowOf({ voices, isOn: true })?.line).toBe(
      'Not enough free space for the voice (872 MB). Free some space, then retry.',
    );
  });

  it.each([
    ['low-disk', 'Not enough free space for the voice (215 MB). Free some space, then retry.'],
    ['network', "Couldn't download the voice. Check your connection, then retry."],
    ['missing', "The voice isn't available to download right now. Retry later."],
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
