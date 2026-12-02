import { describe, expect, it } from 'vitest';
import type { ChipAction } from './callChipTypes';
import { reducerActionOf } from './reducerActionOf';
import { transcribeActionOf } from './transcribeActionOf';

const REDUCER: ReadonlyArray<ChipAction> = [
  { kind: 'join' },
  { kind: 'snooze' },
  { kind: 'hide' },
  { kind: 'return' },
  { kind: 'open', rowKey: 'notify-relay' },
];

const TRANSCRIBE: ReadonlyArray<ChipAction> = [
  { kind: 'transcribe' },
  { kind: 'model-retry' },
  { kind: 'model-cancel' },
  { kind: 'close-saved' },
  { kind: 'recorder', op: 'pause', meetingKey: 'ledger-core-review' },
  { kind: 'recorder', op: 'pause-me', meetingKey: 'ledger-core-review' },
  { kind: 'recorder', op: 'resume-me', meetingKey: 'ledger-core-review' },
  { kind: 'open-meeting', meetingKey: 'ledger-core-review' },
  { kind: 'open-settings', pane: 'microphone' },
];

describe('the two families of chip actions', () => {
  it.each(REDUCER)('keeps $kind for the call chip reducer and away from the recorder', (action) => {
    expect(reducerActionOf({ action })).toBe(action);
    expect(transcribeActionOf({ action })).toBeNull();
  });

  it.each(TRANSCRIBE)('keeps $kind for the recorder and away from the call reducer', (action) => {
    expect(transcribeActionOf({ action })).toBe(action);
    expect(reducerActionOf({ action })).toBeNull();
  });
});
