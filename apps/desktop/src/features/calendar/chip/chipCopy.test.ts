import { describe, expect, it } from 'vitest';
import type { TranscribePhase } from './callChipTranscribeTypes';
import type { ChipView } from './callChipTypes';
import { autoStopLineOf } from './autoStopLineOf';
import type { CallEndReason } from './callEndOf';
import { chipLinesOf } from './chipLinesOf';
import { LEAVE_CHIP_COPY } from './leaveChipCopy';
import { MIC_CHIP_COPY } from './micChipCopy';
import { OFFER_CHIP_COPY } from './offerChipCopy';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';
import { TRANSCRIBING_TITLES } from './transcribingTitles';

const NO_CONTRACTION =
  /\b(?:could not|cannot|can not|do not|does not|did not|is not|are not|will not|have not|has not|I am|I will|I have|you are|you have)\b/i;
const DASHES = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);
const BANNED_WORDS = /\b(?:AI|simply|just|basically|obviously|seamless|leverage)\b/i;
const FIRST_PERSON = /\bI(?:'m|'ve|'ll)?\b/;
const NOW = 1_000_000;
const MINUTE = 60_000;
const REASONS: ReadonlyArray<Exclude<CallEndReason, 'left'>> = [
  'over',
  'long',
  'no-line',
  'next-call',
];
const PHASES: ReadonlyArray<TranscribePhase> = [
  'waiting',
  'live',
  'paused',
  'mic-only',
  'call-only',
  'writing',
  'failed',
];
const FIRST_PERSON_LINES: ReadonlyArray<string> = [
  TRANSCRIBE_CHIP_COPY.hiddenLine,
  TRANSCRIBE_CHIP_COPY.waitingLine,
  TRANSCRIBE_CHIP_COPY.pausedLine,
  TRANSCRIBE_CHIP_COPY.micOnlyLine,
  TRANSCRIBE_CHIP_COPY.callOnlyLine,
  TRANSCRIBE_CHIP_COPY.writingLine,
  TRANSCRIBE_CHIP_COPY.failedLine,
  TRANSCRIBE_CHIP_COPY.noAnswerLine,
  TRANSCRIBE_CHIP_COPY.unknownLinkLine,
  TRANSCRIBE_CHIP_COPY.savedLine,
  TRANSCRIBE_CHIP_COPY.holdingLineStart,
  LEAVE_CHIP_COPY.leftLine,
  LEAVE_CHIP_COPY.leftEndingLine,
  LEAVE_CHIP_COPY.rejoinedLine,
  LEAVE_CHIP_COPY.keptLine,
  LEAVE_CHIP_COPY.endedLine,
  MIC_CHIP_COPY.pausedLine,
  MIC_CHIP_COPY.aloneLine,
  MIC_CHIP_COPY.offWhilePausedLine,
  OFFER_CHIP_COPY.titleStart,
  TRANSCRIBING_TITLES['mic-only'],
  TRANSCRIBING_TITLES['call-only'],
  TRANSCRIBING_TITLES.failed,
];
const LABELS: ReadonlyArray<string> = [
  TRANSCRIBE_CHIP_COPY.transcribeLabel,
  TRANSCRIBE_CHIP_COPY.pauseLabel,
  TRANSCRIBE_CHIP_COPY.resumeLabel,
  TRANSCRIBE_CHIP_COPY.stopLabel,
  TRANSCRIBE_CHIP_COPY.retryLabel,
  TRANSCRIBE_CHIP_COPY.closeLabel,
  TRANSCRIBE_CHIP_COPY.openMeetingLabel,
  TRANSCRIBE_CHIP_COPY.settingsLabel,
  LEAVE_CHIP_COPY.keepGoingLabel,
  OFFER_CHIP_COPY.notNowLabel,
];

const transcribingOf = (phase: TranscribePhase): ChipView => ({
  kind: 'transcribing',
  title: 'Harborline weekly sync',
  meetingKey: 'harborline-sync',
  phase,
  elapsedMs: 0,
  runningSince: null,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  micLine: null,
  keepGoingUntil: null,
  note: null,
  canReturn: true,
  line: null,
  pane: null,
});

const stopLinesOf = (): ReadonlyArray<string> =>
  REASONS.map((reason) =>
    autoStopLineOf({
      callEnd: { reason, warnAt: NOW - MINUTE, stopAt: NOW + 2 * MINUTE },
      now: NOW,
    }),
  ).filter((line): line is string => line !== null);

describe('the call chip copy', () => {
  it('speaks as Goodboy in the first person, with contractions, no dash and no banned word', () => {
    for (const text of [...FIRST_PERSON_LINES, ...stopLinesOf()]) {
      expect(text).toMatch(FIRST_PERSON);
      expect(text).not.toMatch(NO_CONTRACTION);
      expect(text).not.toMatch(DASHES);
      expect(text).not.toMatch(BANNED_WORDS);
    }
    for (const text of [...LABELS, ...Object.values(TRANSCRIBING_TITLES)]) {
      expect(text).not.toMatch(DASHES);
      expect(text).not.toMatch(NO_CONTRACTION);
    }
  });

  it('gives every backstop line a countdown in the first person', () => {
    const lines = stopLinesOf();
    expect(lines).toHaveLength(REASONS.length);
    for (const line of lines) {
      expect(line).toMatch(/ I'm stopping in 2:00\.$/);
    }
    expect(lines).toContain("I haven't heard anything for 20 minutes. I'm stopping in 2:00.");
    expect(lines).toContain("Your next call started. I'm stopping in 2:00.");
  });

  it('names each button by the transcript and keeps Stop transcript as the one stop', () => {
    expect([
      TRANSCRIBE_CHIP_COPY.pauseLabel,
      TRANSCRIBE_CHIP_COPY.resumeLabel,
      TRANSCRIBE_CHIP_COPY.stopLabel,
      TRANSCRIBE_CHIP_COPY.retryLabel,
    ]).toEqual(['Pause transcript', 'Resume transcript', 'Stop transcript', 'Retry']);
    const oneWord: ReadonlyArray<string> = [
      TRANSCRIBE_CHIP_COPY.closeLabel,
      TRANSCRIBE_CHIP_COPY.retryLabel,
    ];
    for (const label of LABELS.filter((item) => !oneWord.includes(item))) {
      expect(label.split(' ').length).toBeGreaterThanOrEqual(2);
      expect(label).not.toMatch(/\bdelete\b/i);
      expect(label).not.toMatch(/[.…]$/);
    }
  });

  it('writes the waiting, mic only, call only, writing and failed titles as I', () => {
    expect(TRANSCRIBING_TITLES).toEqual({
      waiting: 'Waiting for the call',
      live: 'Transcribing',
      paused: 'Paused',
      'mic-only': 'I hear your mic only',
      'call-only': 'I hear the call only',
      writing: 'Saving the transcript',
      failed: "I can't transcribe",
    });
    for (const phase of PHASES) {
      expect(chipLinesOf({ view: transcribingOf(phase), now: NOW }).title).toBe(
        TRANSCRIBING_TITLES[phase],
      );
    }
  });

  it('says what I hear and what to allow, in System Settings, with no macOS jargon', () => {
    expect(TRANSCRIBE_CHIP_COPY.micOnlyLine).toBe(
      'I hear your mic but not the call. Allow System Audio Recording for Goodboy in System Settings.',
    );
    expect(TRANSCRIBE_CHIP_COPY.callOnlyLine).toBe(
      'I hear the call but not you. Allow Microphone for Goodboy in System Settings, or plug in an input.',
    );
    expect(TRANSCRIBE_CHIP_COPY.waitingLine).toBe(
      "I haven't heard the call yet. A waiting room or a silent call is normal.",
    );
    expect(TRANSCRIBE_CHIP_COPY.pausedLine).toBe(
      'I hear nothing while paused. The transcript shows the gap.',
    );
  });

  it('says it keeps the text and no audio once saved, and never says deleted', () => {
    expect(TRANSCRIBE_CHIP_COPY.savedLine).toBe(
      'I kept the text and no audio. Open the meeting to name voices and prepare a report.',
    );
    expect(TRANSCRIBE_CHIP_COPY.savedLine).not.toMatch(/deleted/i);
    expect(TRANSCRIBE_CHIP_COPY.hiddenLine).toBe(
      "I'm hidden from screen sharing and recordings. I show the state and time, never the text.",
    );
  });

  it('keeps no retired chip string', () => {
    const all = [
      ...Object.values(TRANSCRIBE_CHIP_COPY),
      ...Object.values(TRANSCRIBING_TITLES),
      ...Object.values(LEAVE_CHIP_COPY),
    ].join('\n');
    for (const retired of [
      'Goodboy hears',
      'Goodboy keeps writing',
      'Capture stopped',
      'Nothing is heard',
      'Waiting for call audio',
      'Writing the transcript',
      'Stop and delete',
      'Mic only',
      'Call only',
    ]) {
      expect(all).not.toContain(retired);
    }
  });
});
