import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { ALLOW_ASK_COPY } from './allowAskCopy';
import { allowAskLineOf } from './allowAskLineOf';
import { callNoticeOf } from './callNoticeOf';
import { CONTACTS_LINE } from './contactsLine';
import { deleteForGoodConfirmOf } from './deleteForGoodConfirmOf';
import { KEEP_TRANSCRIPT_LABEL } from './keepTranscriptLabel';
import { modelDownloadLineOf } from './modelDownloadLineOf';
import { PREPARE_REPORT_COPY } from './prepareReportCopy';
import { prepareReportDisclosureOf } from './prepareReportDisclosureOf';
import { removeLinesConfirmOf } from './removeLinesConfirmOf';
import { retentionChangeLineOf } from './retentionChangeLineOf';
import { retentionLineOf } from './retentionLineOf';
import { SESSION_BRIEF_LINE } from './sessionBriefLine';
import { START_TRANSCRIBING_COPY } from './startTranscribingCopy';
import { stopAndDeleteConfirmOf } from './stopAndDeleteConfirmOf';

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
  ...Object.values(stopAndDeleteConfirmOf({ minutes: 12 })),
  ...Object.values(stopAndDeleteConfirmOf({ minutes: 1 })),
  ...Object.values(removeLinesConfirmOf({ speakerName: 'Teo', lineCount: 41 })),
  ...Object.values(deleteForGoodConfirmOf({ minutes: 41 })),
  retentionLineOf({ deletedOn: '2 Mar' }),
  KEEP_TRANSCRIPT_LABEL,
  retentionChangeLineOf({ days: 30, transcriptCount: 4 }),
  ...Object.values(PREPARE_REPORT_COPY),
  prepareReportDisclosureOf({ words: 6420, providerLabel: PROVIDER }),
  ...Object.values(ALLOW_ASK_COPY),
  allowAskLineOf({ words: 6420, providerLabel: PROVIDER }),
  SESSION_BRIEF_LINE,
  modelDownloadLineOf({ modelName: 'Whisper large-v3-turbo', sizeBytes: 601_882_624 }),
  CONTACTS_LINE,
];

const LABELS: ReadonlyArray<string> = [
  START_TRANSCRIBING_COPY.copyNoticeLabel,
  START_TRANSCRIBING_COPY.cancelLabel,
  START_TRANSCRIBING_COPY.startLabel,
  stopAndDeleteConfirmOf({ minutes: 2 }).confirmLabel,
  stopAndDeleteConfirmOf({ minutes: 2 }).cancelLabel,
  removeLinesConfirmOf({ speakerName: 'Teo', lineCount: 2 }).confirmLabel,
  deleteForGoodConfirmOf({ minutes: 2 }).confirmLabel,
  KEEP_TRANSCRIPT_LABEL,
  PREPARE_REPORT_COPY.label,
  PREPARE_REPORT_COPY.showSentLabel,
  PREPARE_REPORT_COPY.hideSentLabel,
  ALLOW_ASK_COPY.allowLabel,
  ALLOW_ASK_COPY.stopLabel,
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
    expect(line).toContain('Stop and delete');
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
    expect(stopAndDeleteConfirmOf({ minutes: 3 }).title.endsWith('?')).toBe(true);
    expect(removeLinesConfirmOf({ speakerName: 'Teo', lineCount: 3 }).title.endsWith('?')).toBe(
      true,
    );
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

  it('writes the retention line as Deleted on and a date', () => {
    expect(retentionLineOf({ deletedOn: '2 Mar' })).toBe('Deleted on 2 Mar');
    expect(KEEP_TRANSCRIPT_LABEL).toBe('Keep this transcript');
  });

  it('writes the report disclosure with the size and the provider history line', () => {
    expect(prepareReportDisclosureOf({ words: 6420, providerLabel: PROVIDER })).toBe(
      "Sends 6,420 words to Claude. A copy may remain in your provider's own history.",
    );
  });

  it('writes the Ask line with the size', () => {
    expect(allowAskLineOf({ words: 6420, providerLabel: PROVIDER })).toContain(
      'about 6,420 words to Claude',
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
    expect(CONTACTS_LINE).toContain('only a guest');
    expect(CONTACTS_LINE).toContain('thumbnail');
  });

  it('names no Gravatar anywhere in the deck', () => {
    const files = readdirSync(__dirname).filter((name) => !name.endsWith('.test.ts'));
    for (const name of files) {
      expect(readFileSync(join(__dirname, name), 'utf8')).not.toMatch(/gravatar/i);
    }
  });
});
