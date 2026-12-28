import { describe, expect, it } from 'vitest';
import { replyNoteLineOf } from './replyNoteLineOf';
import type { ReplyNote } from './replyTypes';

const CALL: ReplyNote = {
  kind: 'silent',
  isRecording: false,
  app: 'Acme Meet',
  isOnSpeakers: false,
};

describe('the line about a call', () => {
  it.each<readonly [Partial<ReplyNote>, string]>([
    [{}, "Silent, you're in a call on Acme Meet."],
    [{ app: null }, "Silent, you're in a call."],
    [{ kind: 'cut' }, "Stopped, you're in a call on Acme Meet."],
    [{ isRecording: true, app: null }, 'Silent, this meeting is being recorded.'],
    [{ kind: 'cut', isRecording: true, app: null }, 'Stopped, this meeting is being recorded.'],
    [{ kind: 'heard' }, "You're in a call on Acme Meet. If you share audio, they hear this."],
    [{ kind: 'heard', app: null }, "You're in a call. If you share audio, they hear this."],
    [
      { kind: 'heard', isOnSpeakers: true },
      "You're in a call on Acme Meet. They can hear this through your microphone.",
    ],
  ])('says %o', (patch, line) => {
    expect(replyNoteLineOf({ note: { ...CALL, ...patch } })).toBe(line);
  });
});
