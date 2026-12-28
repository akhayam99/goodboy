import { describe, expect, it } from 'vitest';
import { replyNoteLineOf } from './replyNoteLineOf';
import type { ReplyNote } from './replyTypes';

const CALL: ReplyNote = {
  kind: 'silent',
  isRecording: false,
  isQuestion: false,
  app: 'Acme Meet',
  isOnSpeakers: false,
};

describe('the line about a call', () => {
  it.each<readonly [Partial<ReplyNote>, string]>([
    [{}, 'Silent, you were in a call on Acme Meet.'],
    [{ app: null }, 'Silent, you were in a call.'],
    [{ kind: 'cut' }, 'Stopped, you were in a call on Acme Meet.'],
    [{ isRecording: true, app: null }, 'Silent, a meeting was being recorded.'],
    [{ kind: 'cut', isRecording: true, app: null }, 'Stopped, a meeting was being recorded.'],
    [{ isQuestion: true }, 'Silent, someone in your call on Acme Meet could have answered.'],
    [
      { kind: 'cut', isQuestion: true, app: null },
      'Stopped, someone in your call could have answered.',
    ],
    [
      { kind: 'heard' },
      "You're in a call on Acme Meet. They can hear this if you share audio or use speakers.",
    ],
    [
      { kind: 'heard', app: null },
      "You're in a call. They can hear this if you share audio or use speakers.",
    ],
    [
      { kind: 'heard', isOnSpeakers: true },
      "You're in a call on Acme Meet. They can hear this through your microphone.",
    ],
    [
      { kind: 'was-heard' },
      'You were in a call on Acme Meet. They could hear this if you shared audio or used speakers.',
    ],
    [
      { kind: 'was-heard', isOnSpeakers: true },
      'You were in a call on Acme Meet. They could hear this through your microphone.',
    ],
  ])('says %o', (patch, line) => {
    expect(replyNoteLineOf({ note: { ...CALL, ...patch } })).toBe(line);
  });
});
