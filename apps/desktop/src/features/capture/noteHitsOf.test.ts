import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type WorkspaceId } from '@goodboy/types';
import { noteHitsOf, type NoteHit } from './noteHitsOf';
import { noteEntryOf } from './testing/noteEntryOf';

const HERE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const AWAY = brandId<WorkspaceId>({ value: 'ws-northwind' });

type FindParams = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly query: string;
  readonly max?: number;
};

type HitParams = {
  readonly hit: NoteHit | undefined;
};

const find = ({ entries, query, max = 8 }: FindParams) =>
  noteHitsOf({ entries, query, workspaceId: HERE, max });

const markedOf = ({ hit }: HitParams): ReadonlyArray<string> =>
  [...(hit?.title ?? []), ...(hit?.inside ?? [])]
    .filter((segment) => segment.isMatch)
    .map((segment) => segment.text);

const ROBIN = noteEntryOf({ id: 'robin', text: 'Call Robin about the relay', createdAt: 3 });
const LONG = noteEntryOf({
  id: 'long',
  text: 'Settlement rounding',
  body: `${'HB-1200, '.repeat(540)}\nThe backup ran at night`,
  createdAt: 2,
});

describe('noteHitsOf', () => {
  it('starts at two letters, and finds nothing for a text of two lines', () => {
    expect(find({ entries: [ROBIN], query: 'r' }).hits).toEqual([]);
    expect(find({ entries: [ROBIN], query: ' ro ' }).hits).toHaveLength(1);
    expect(find({ entries: [ROBIN], query: 'robin\nrelay' }).hits).toEqual([]);
  });

  it('finds a word deep inside a long note and shows the words around it', () => {
    const [hit] = find({ entries: [ROBIN, LONG], query: 'backup' }).hits;

    expect(hit?.entry.id).toBe('long');
    expect(hit?.inside?.map((segment) => segment.text).join('')).toContain('backup ran at night');
    expect(markedOf({ hit })).toEqual(['backup']);
  });

  it('reads accents and capitals the same, and marks the letters as they are written', () => {
    const entry = noteEntryOf({ id: 'city', text: 'Perché CITTÀ alta è chiusa' });

    expect(markedOf({ hit: find({ entries: [entry], query: 'citta' }).hits[0] })).toEqual([
      'CITTÀ',
    ]);
  });

  it('finds words in another order, after the lines that hold the phrase', () => {
    const phrase = noteEntryOf({ id: 'phrase', text: 'relay robin', createdAt: 1 });
    const { hits } = find({ entries: [ROBIN, phrase], query: 'relay robin' });

    expect(hits.map(({ entry }) => entry.id)).toEqual(['phrase', 'robin']);
  });

  it('puts this workspace first, then what is done, then the other workspaces', () => {
    const entries = [
      noteEntryOf({ id: 'away', text: 'robin', workspaceId: AWAY, createdAt: 9 }),
      noteEntryOf({ id: 'done', text: 'robin', doneAt: 5, createdAt: 8 }),
      ROBIN,
    ];

    expect(find({ entries, query: 'robin' }).hits.map(({ entry }) => entry.id)).toEqual([
      'robin',
      'done',
      'away',
    ]);
  });

  it('says how many more there are', () => {
    const entries = Array.from({ length: 200 }, (_, index) =>
      noteEntryOf({ id: `line-${index}`, text: `Look at notify-relay ${index}` }),
    );
    const { hits, more } = find({ entries, query: 'notify' });

    expect(hits).toHaveLength(8);
    expect(more).toBe(192);
  });

  it('takes a word of 240 letters, right to left text and marks of a pattern as they are', () => {
    const word = 'settlement_'.repeat(22);
    const entries = [
      noteEntryOf({ id: 'word', text: word }),
      noteEntryOf({ id: 'arabic', text: 'مراجعة حدود المدفوعات' }),
      noteEntryOf({ id: 'marks', text: 'cost (a+b)* is $5' }),
    ];

    expect(find({ entries, query: word }).hits[0]?.entry.id).toBe('word');
    expect(find({ entries, query: 'حدود' }).hits[0]?.entry.id).toBe('arabic');
    expect(find({ entries, query: '(a+b)*' }).hits[0]?.entry.id).toBe('marks');
  });
});
