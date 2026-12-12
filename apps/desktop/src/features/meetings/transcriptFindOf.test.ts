import { describe, expect, it } from 'vitest';
import type { MeetingTranscriptLine } from '@goodboy/types';
import { transcriptFindOf } from './transcriptFindOf';
import { transcriptTurnsOf } from './transcriptTurnsOf';

type LineParams = {
  readonly id: string;
  readonly channel: 'mic' | 'call';
  readonly speakerKey: string | null;
  readonly text: string;
};

const lineOf = ({ id, channel, speakerKey, text }: LineParams): MeetingTranscriptLine => ({
  id,
  channel,
  startMs: 0,
  endMs: 1_000,
  text,
  speakerKey,
});

const LINES = [
  lineOf({ id: '1', channel: 'mic', speakerKey: null, text: 'Ship notify-relay' }),
  lineOf({ id: '2', channel: 'call', speakerKey: 'a', text: 'Harborline agrees' }),
  lineOf({ id: '3', channel: 'call', speakerKey: 'a', text: 'Cut over on Friday' }),
];

const NAMES = new Map([['a', 'Mara Acme']]);

describe('transcriptFindOf', () => {
  it('returns every line for an empty query', () => {
    expect(transcriptFindOf({ lines: LINES, names: NAMES, query: '  ' })).toEqual(LINES);
  });

  it('matches the text without caring about case', () => {
    expect(
      transcriptFindOf({ lines: LINES, names: NAMES, query: 'FRIDAY' }).map((line) => line.id),
    ).toEqual(['3']);
  });

  it('matches the name of the speaker', () => {
    expect(
      transcriptFindOf({ lines: LINES, names: NAMES, query: 'mara' }).map((line) => line.id),
    ).toEqual(['2', '3']);
  });
});

describe('transcriptTurnsOf', () => {
  it('joins following lines of the same speaker into one turn', () => {
    const turns = transcriptTurnsOf({ lines: LINES, names: NAMES });

    expect(turns.map((turn) => [turn.label, turn.lines.length])).toEqual([
      ['You', 1],
      ['Mara Acme', 2],
    ]);
  });
});
