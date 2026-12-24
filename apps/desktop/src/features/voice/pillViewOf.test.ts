import { describe, expect, it } from 'vitest';
import type { VoiceDictation, VoiceHeard } from '../../store/slices/voice/state';
import { pillViewOf } from './pillViewOf';

const heard = (patch: Partial<VoiceHeard>): VoiceHeard => ({
  id: 'heard-one',
  captureId: null,
  said: 'merge the payments-api branch',
  pendingWords: '',
  source: 'voice',
  language: 'en',
  verdict: 'working',
  error: null,
  ...patch,
});

const DICTATION: VoiceDictation = {
  fieldId: 'field-one',
  name: 'Goal',
  captureId: null,
  said: 'fix the drift',
  pendingWords: '',
};

describe('the top bar pill', () => {
  it('shows the words while a phrase works and no card shows', () => {
    expect(
      pillViewOf({
        isPaneOpen: false,
        isCardShown: false,
        mic: 'working',
        heard: heard({}),
        dictation: null,
      }),
    ).toEqual({ kind: 'working', said: 'merge the payments-api branch' });
  });

  it('shows nothing while the card shows, so the red microphone is the only sign', () => {
    expect(
      pillViewOf({
        isPaneOpen: false,
        isCardShown: true,
        mic: 'listening',
        heard: heard({ verdict: 'listening', pendingWords: 'branch' }),
        dictation: null,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('keeps the pill for dictation while a card shows', () => {
    expect(
      pillViewOf({
        isPaneOpen: false,
        isCardShown: true,
        mic: 'listening',
        heard: null,
        dictation: DICTATION,
      }),
    ).toMatchObject({ kind: 'dictating', name: 'Goal' });
  });

  it('keeps the unloaded line in the pill when no card shows', () => {
    expect(
      pillViewOf({
        isPaneOpen: false,
        isCardShown: false,
        mic: 'ready',
        heard: heard({ verdict: 'unloaded' }),
        dictation: null,
      }),
    ).toMatchObject({ kind: 'unloaded' });
  });
});
