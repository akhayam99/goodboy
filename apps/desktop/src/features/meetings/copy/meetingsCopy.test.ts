import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { MIC_CHIP_COPY } from '../../calendar/chip/micChipCopy';
import { TRANSCRIBE_CHIP_COPY } from '../../calendar/chip/transcribeChipCopy';
import { callNoticeOf } from './callNoticeOf';
import { CONTACTS_LINE } from './contactsLine';
import { deleteForGoodConfirmOf } from './deleteForGoodConfirmOf';
import { deletedLineOf } from './deletedLineOf';
import { modelDownloadLineOf } from './modelDownloadLineOf';
import { PREPARE_REPORT_COPY } from './prepareReportCopy';
import { prepareReportDisclosureOf } from './prepareReportDisclosureOf';
import { SESSION_BRIEF_LINE } from './sessionBriefLine';
import { START_TRANSCRIBING_COPY } from './startTranscribingCopy';

const BANNED_WORDS =
  /\b(?:AI|simply|just|basically|obviously|powered by|intelligent|smart|seamless|leverage|unlock|empower|streamline)\b/i;
const NO_CONTRACTION =
  /\b(?:could not|cannot|do not|does not|is not|are not|will not|have not|Try again)\b/;
const FIRST_PERSON = /\b(?:I|me|my|myself)\b/i;
const RETIRED_LABELS: ReadonlyArray<string> = [
  'Keep',
  'Keep forever',
  'Remove',
  'Delete',
  'Stop',
  'Done',
  'Hide',
  'Not now',
  'See what is sent',
  'Hide chip',
  'Tell the others',
  'I told them, start',
];

const PROVIDER = 'Claude';

const NOTICE = callNoticeOf({ providerLabel: PROVIDER });

const STRINGS: ReadonlyArray<string> = [
  ...Object.values(START_TRANSCRIBING_COPY),
  ...Object.values(deleteForGoodConfirmOf({ minutes: 41 })),
  ...Object.values(deletedLineOf({ minutes: 41 })),
  ...Object.values(deletedLineOf({ minutes: 1 })),
  ...Object.values(PREPARE_REPORT_COPY),
  prepareReportDisclosureOf({ words: 6420, providerLabel: PROVIDER }),
  SESSION_BRIEF_LINE,
  modelDownloadLineOf({ modelName: 'Whisper large-v3-turbo', sizeBytes: 601_882_624 }),
  CONTACTS_LINE,
];

const LABELS: ReadonlyArray<string> = [
  START_TRANSCRIBING_COPY.copyNoticeLabel,
  START_TRANSCRIBING_COPY.cancelLabel,
  START_TRANSCRIBING_COPY.startLabel,
  deleteForGoodConfirmOf({ minutes: 2 }).confirmLabel,
  PREPARE_REPORT_COPY.createLabel,
  PREPARE_REPORT_COPY.showSentLabel,
  PREPARE_REPORT_COPY.hideSentLabel,
];

describe('meetings copy deck', () => {
  it('keeps banned words out of every string', () => {
    for (const text of [...STRINGS, NOTICE]) {
      expect(text).not.toMatch(BANNED_WORDS);
    }
  });

  it('keeps em and en dashes out of every string', () => {
    for (const text of [...STRINGS, NOTICE]) {
      expect(text).not.toMatch(new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`));
    }
  });

  it('uses contractions in every string a reader sees', () => {
    for (const text of STRINGS) {
      expect(text).not.toMatch(NO_CONTRACTION);
    }
  });

  it('keeps the call notice the one first person string', () => {
    expect(NOTICE).toMatch(FIRST_PERSON);
    for (const text of STRINGS) {
      expect(text).not.toMatch(FIRST_PERSON);
    }
  });

  it('keeps the chip strings in the first person, with contractions', () => {
    for (const line of [
      TRANSCRIBE_CHIP_COPY.hiddenLine,
      TRANSCRIBE_CHIP_COPY.savedLine,
      TRANSCRIBE_CHIP_COPY.micOnlyLine,
      TRANSCRIBE_CHIP_COPY.unknownLinkLine,
    ]) {
      expect(line).toMatch(FIRST_PERSON);
      expect(line).not.toMatch(NO_CONTRACTION);
    }
  });

  it('keeps the Stop the consent step names as the first word of the chip stop button', () => {
    const named = /press (Stop) on the call chip/.exec(
      START_TRANSCRIBING_COPY.noticeIsNotConsentLine,
    );
    expect(named).not.toBeNull();
    expect(TRANSCRIBE_CHIP_COPY.stopLabel.startsWith(named?.[1] ?? '?')).toBe(true);
    expect(TRANSCRIBE_CHIP_COPY.stopLabel).toBe('Stop transcript');
  });

  it('tells the lawyer the chip button is Stop transcript while the legal string says Stop', () => {
    const brief = readFileSync(
      join(__dirname, '../../../../../../docs/privacy/lawyer-brief.md'),
      'utf8',
    ).replace(/\s+/g, ' ');
    expect(brief).toContain(
      'The legal string keeps the word Stop and the chip button is Stop transcript',
    );
  });

  it('names the provider in the notice and offers the others a way to object', () => {
    expect(NOTICE).toContain(PROVIDER);
    expect(NOTICE).toContain('tell me and I will stop and delete it');
    expect(NOTICE).toContain('not keeping the audio');
  });

  it('tells the user the notice is not consent and that getting it is up to them', () => {
    const line = START_TRANSCRIBING_COPY.noticeIsNotConsentLine;
    expect(line).toContain("isn't their consent");
    expect(line).toContain("need everyone's consent");
    expect(line).toContain('up to you');
    expect(line).toContain(
      'press Cancel. Once it runs, press Stop on the call chip, then delete the transcript on the meeting page.',
    );
  });

  it('claims no audio is stored, because none is written', () => {
    expect(START_TRANSCRIBING_COPY.line).toContain('never the audio');
    expect(START_TRANSCRIBING_COPY.line).not.toMatch(/deleted/);
  });

  it('has no option label that says I, me or my, or a retired label', () => {
    for (const label of LABELS) {
      expect(label).not.toMatch(FIRST_PERSON);
      expect(RETIRED_LABELS).not.toContain(label);
      expect(label).not.toMatch(/[.…]$/);
    }
  });

  it('allows me in a label only for Pause me and Resume me, on the call chip', () => {
    const chipLabels = [MIC_CHIP_COPY.pauseLabel, MIC_CHIP_COPY.resumeLabel];
    expect(chipLabels).toEqual(['Pause me', 'Resume me']);
    for (const label of chipLabels) {
      expect(label).toMatch(FIRST_PERSON);
      expect(label.split(' ').length).toBeGreaterThanOrEqual(2);
      expect(LABELS).not.toContain(label);
    }
    expect(MIC_CHIP_COPY.pausedLine).toMatch(/^I'm not writing your mic\. I'm still/);
    expect(MIC_CHIP_COPY.pausedLine).not.toMatch(NO_CONTRACTION);
    expect(MIC_CHIP_COPY.pausedLine).not.toMatch(BANNED_WORDS);
    for (const line of [MIC_CHIP_COPY.aloneLine, MIC_CHIP_COPY.offWhilePausedLine]) {
      expect(line).toMatch(/^I'm /);
      expect(line).not.toMatch(NO_CONTRACTION);
      expect(line).not.toMatch(BANNED_WORDS);
    }
  });

  it('writes every label as a verb and an object', () => {
    for (const label of LABELS.filter((item) => item !== 'Cancel')) {
      expect(label.split(' ').length).toBeGreaterThanOrEqual(2);
    }
    expect(START_TRANSCRIBING_COPY.cancelLabel).toBe('Cancel');
  });

  it('says Show, never See', () => {
    expect(PREPARE_REPORT_COPY.showSentLabel.startsWith('Show')).toBe(true);
    for (const text of STRINGS) {
      expect(text).not.toMatch(/\bSee\b/);
    }
  });

  it('keeps a confirm title as a question and its action as the label', () => {
    expect(deleteForGoodConfirmOf({ minutes: 3 }).title.endsWith('?')).toBe(true);
    expect(deleteForGoodConfirmOf({ minutes: 3 }).confirmLabel).toBe('Delete for good');
  });

  it('says what stays after Delete for good', () => {
    const { line } = deleteForGoodConfirmOf({ minutes: 41 });
    expect(line).toContain('Todos and sessions made from action items keep their one line');
    expect(line).toContain('A provider may keep a copy');
    expect(line).toContain('database backups made before an update may hold the text');
    expect(line).toContain('Your notes stay');
  });

  it('says what goes and what stays in the Undo line, backups sentence included', () => {
    const { line, undoLabel } = deletedLineOf({ minutes: 41 });
    expect(line.startsWith('Deleted 41 minutes of text, the speaker names and the report.')).toBe(
      true,
    );
    expect(line).toContain('Your notes stay');
    expect(line).toContain('Todos and sessions made from action items keep their one line');
    expect(line).toContain('A provider may keep a copy of the text you sent for a report');
    expect(line).toContain(
      'The two newest database backups made before an update may hold the text until they are replaced.',
    );
    expect(undoLabel).toBe('Undo');
  });

  it('keeps the same what-stays sentences in the Undo line and the bulk confirm', () => {
    const stays = deletedLineOf({ minutes: 2 }).line.replace(/^Deleted [^.]*\. /, '');
    expect(deleteForGoodConfirmOf({ minutes: 2 }).line).toContain(stays);
  });

  it('keeps the retired Stop and delete label out of every string', () => {
    const text = [...STRINGS, NOTICE].join('\n');
    expect(text).not.toMatch(/Stop and delete/);
  });

  it('writes the report disclosure with the size and the provider history line', () => {
    expect(prepareReportDisclosureOf({ words: 6420, providerLabel: PROVIDER })).toBe(
      "Sends 6,420 words to Claude. A copy may remain in your provider's own history.",
    );
  });

  it('keeps the session brief to the action line', () => {
    expect(SESSION_BRIEF_LINE).toContain('this action line and nothing else');
    expect(SESSION_BRIEF_LINE).toContain('meeting title stay out');
  });

  it('says the model download carries nothing from a call or a note', () => {
    const line = modelDownloadLineOf({
      modelName: 'Whisper large-v3-turbo',
      sizeBytes: 601_882_624,
    });
    expect(line).toContain('574 MB');
    expect(line).toContain('on GitHub');
    expect(line).toContain('carries nothing from your calls or notes');
  });

  it('says Contacts is read for a thumbnail only', () => {
    expect(CONTACTS_LINE).toContain('Only a guest');
    expect(CONTACTS_LINE).toContain('thumbnail');
  });

  it('quotes the shipped strings word for word in the deck the lawyer reads', () => {
    const deck = readFileSync(
      join(__dirname, '../../../../../../docs/privacy/meetings-copy.md'),
      'utf8',
    )
      .replace(/^> /gm, '')
      .replace(/\s+/g, ' ');
    for (const text of [
      START_TRANSCRIBING_COPY.title,
      START_TRANSCRIBING_COPY.line,
      START_TRANSCRIBING_COPY.noticeIsNotConsentLine,
      [
        START_TRANSCRIBING_COPY.copyNoticeLabel,
        START_TRANSCRIBING_COPY.cancelLabel,
        START_TRANSCRIBING_COPY.startLabel,
      ].join(', '),
      CONTACTS_LINE,
      SESSION_BRIEF_LINE,
      modelDownloadLineOf({ modelName: 'Whisper large-v3-turbo', sizeBytes: 601_882_624 }),
      prepareReportDisclosureOf({ words: 6420, providerLabel: PROVIDER }),
      NOTICE,
    ]) {
      expect(deck).toContain(text);
    }
  });

  it('names no Gravatar anywhere in the deck', () => {
    const files = readdirSync(__dirname).filter((name) => !name.endsWith('.test.ts'));
    for (const name of files) {
      expect(readFileSync(join(__dirname, name), 'utf8')).not.toMatch(/gravatar/i);
    }
  });
});
