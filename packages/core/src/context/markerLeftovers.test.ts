import { describe, expect, it } from 'vitest';
import { hostActionsOf } from '../auto/hostActions';
import { parseOutcomeLine } from '../auto/outcome';
import { parseArtifactEnvelope } from '../artifacts/parseArtifactEnvelope';
import {
  extractAllCommentResolved,
  extractHandoff,
  extractMarkers,
  extractStepDone,
  stripControlMarkers,
} from './marker-parsing';

const ARTIFACT_JSON = JSON.stringify({
  title: 'Harborline report',
  format: 'markdown',
  content: '## Outcome\nshipped',
});

type Row = {
  readonly label: string;
  readonly text: string;
  readonly visible: string;
  readonly parsed: (text: string) => unknown;
  readonly value: unknown;
};

const outcome = (text: string): unknown => parseOutcomeLine({ text });
const question = (text: string): unknown => extractMarkers(text).questions[0]?.text ?? null;
const resolved = (text: string): unknown => extractMarkers(text).resolved;
const stepDone = (text: string): unknown => extractStepDone(text);
const handoff = (text: string): unknown => extractHandoff(text)?.reason ?? null;
const commentResolved = (text: string): unknown => extractAllCommentResolved(text);
const actions = (text: string): unknown => hostActionsOf({ text });
const artifact = (text: string): unknown => parseArtifactEnvelope(text).status;
const isArtifactRow = ({ row }: { readonly row: Row }): boolean => row.label.startsWith('artifact');

const ROWS: ReadonlyArray<Row> = [
  {
    label: 'outcome well formed',
    text: 'Done.\n<<outcome>>All checks green.<</outcome>>',
    visible: 'Done.',
    parsed: outcome,
    value: 'All checks green.',
  },
  {
    label: 'outcome closer one bracket long',
    text: 'Done.\n<<outcome>>All checks green.</outcome>>',
    visible: 'Done.',
    parsed: outcome,
    value: 'All checks green.',
  },
  {
    label: 'outcome closer one bracket short',
    text: 'Done.\n<<outcome>>All checks green.<</outcome>',
    visible: 'Done.',
    parsed: outcome,
    value: 'All checks green.',
  },
  {
    label: 'outcome closer with a space',
    text: 'Done.\n<<outcome>>All checks green.<</outcome >>',
    visible: 'Done.',
    parsed: outcome,
    value: 'All checks green.',
  },
  {
    label: 'outcome closer with the slash in the wrong place',
    text: 'Done.\n<<outcome>>All checks green.</<outcome>>',
    visible: 'Done.',
    parsed: outcome,
    value: 'All checks green.',
  },
  {
    label: 'outcome closer cut at the end of the message',
    text: 'Done.\n<<outcome>>Branch is clean: one commit on main.<',
    visible: 'Done.',
    parsed: outcome,
    value: 'Branch is clean: one commit on main.',
  },
  {
    label: 'outcome closer cut after the slash',
    text: 'Done.\n<<outcome>>Branch is clean.<</outc',
    visible: 'Done.',
    parsed: outcome,
    value: 'Branch is clean.',
  },
  {
    label: 'question well formed',
    text: 'Need input.\n<<ctx-question blocking="true">>Which one?<</ctx-question>>',
    visible: 'Need input.',
    parsed: question,
    value: 'Which one?',
  },
  {
    label: 'question closer one bracket long',
    text: 'Need input.\n<<ctx-question blocking="true">>Which one?</ctx-question>>',
    visible: 'Need input.',
    parsed: question,
    value: 'Which one?',
  },
  {
    label: 'question closer with the slash in the wrong place',
    text: 'Need input.\n<<ctx-question blocking="true">>Which one?</<ctx-question>>',
    visible: 'Need input.',
    parsed: question,
    value: 'Which one?',
  },
  {
    label: 'question with unquoted attributes',
    text: 'Need input.\n<<ctx-question blocking=true>>Which one?<</ctx-question>>',
    visible: 'Need input.',
    parsed: question,
    value: 'Which one?',
  },
  {
    label: 'resolved closer one bracket long',
    text: 'Fine.\n<<ctx-resolved>>wal mode<</ctx-resolved>>',
    visible: 'Fine.',
    parsed: resolved,
    value: ['wal mode'],
  },
  {
    label: 'resolved closer one bracket long, broken',
    text: 'Fine.\n<<ctx-resolved>>wal mode</ctx-resolved>>',
    visible: 'Fine.',
    parsed: resolved,
    value: ['wal mode'],
  },
  {
    label: 'step-done well formed',
    text: 'Ready.\n<<step-done id="abc" status="returned" needs="shell">>',
    visible: 'Ready.',
    parsed: stepDone,
    value: { id: 'abc' },
  },
  {
    label: 'step-done opener wrapped to the next line',
    text: 'Ready.\n<<step-done id="abc" status="returned"\n needs="shell">>',
    visible: 'Ready.',
    parsed: stepDone,
    value: { id: 'abc' },
  },
  {
    label: 'handoff opener wrapped inside a quoted value',
    text: 'Ready.\n<<handoff kind=implementer reason="Plan complete,\n4 ordered parts">>',
    visible: 'Ready.',
    parsed: handoff,
    value: 'Plan complete, 4 ordered parts',
  },
  {
    label: 'comment-resolved wrapped inside a sha',
    text: 'Fixed.\n<<comment-resolved threadId="T1" commitSha="0123\n4567">>',
    visible: 'Fixed.',
    parsed: commentResolved,
    value: [{ threadId: 'T1', commitSha: '01234567' }],
  },
  {
    label: 'comment-resolved well formed',
    text: 'Fixed.\n<<comment-resolved threadId="T1" commitSha="01234567">>',
    visible: 'Fixed.',
    parsed: commentResolved,
    value: [{ threadId: 'T1', commitSha: '01234567' }],
  },
  {
    label: 'empty thread-resolve well formed',
    text: 'Closing.\n<<thread-resolve id="PRRT_kwDOledger1">><</thread-resolve>>',
    visible: 'Closing.',
    parsed: actions,
    value: [{ kind: 'resolve', threadId: 'PRRT_kwDOledger1' }],
  },
  {
    label: 'empty thread-resolve with a single bracket opener',
    text: 'Closing.\n<<thread-resolve id="PRRT_kwDOledger1"><</thread-resolve>>',
    visible: 'Closing.',
    parsed: actions,
    value: [{ kind: 'resolve', threadId: 'PRRT_kwDOledger1' }],
  },
  {
    label: 'thread-reply closer one bracket short',
    text: 'Closing.\n<<thread-reply id="PRRT_kwDOledger1">>Fixed.<</thread-reply>',
    visible: 'Closing.',
    parsed: actions,
    value: [{ kind: 'reply', threadId: 'PRRT_kwDOledger1', body: 'Fixed.' }],
  },
  {
    label: 'a marker named in backticks stays text',
    text: 'Write `<<thread-resolve>>` when a thread is settled.',
    visible: 'Write `<<thread-resolve>>` when a thread is settled.',
    parsed: actions,
    value: [],
  },
  {
    label: 'a block quoted in backticks stays text',
    text: 'Write `<<outcome>>one line<</outcome>>` last.',
    visible: 'Write `<<outcome>>one line<</outcome>>` last.',
    parsed: () => null,
    value: null,
  },
  {
    label: 'a marker named inside a code fence stays text',
    text: 'Example:\n```\n<<thread-resolve id="PRRT_x">><</thread-resolve>>\n```',
    visible: 'Example:\n```\n<<thread-resolve id="PRRT_x">><</thread-resolve>>\n```',
    parsed: () => null,
    value: null,
  },
  {
    label: 'artifact with unquoted attributes',
    text: `<<artifact v=1 kind=report>>\n${ARTIFACT_JSON}\n<</artifact>>`,
    visible: '',
    parsed: artifact,
    value: 'captured',
  },
  {
    label: 'artifact closer one bracket long',
    text: `<<artifact v=1 kind=report>>\n${ARTIFACT_JSON}\n</artifact>>`,
    visible: '',
    parsed: artifact,
    value: 'captured',
  },
];

describe('marker leftovers', () => {
  for (const row of ROWS) {
    it(`parses and hides: ${row.label}`, () => {
      expect(row.parsed(row.text)).toEqual(row.value);
      if (isArtifactRow({ row })) {
        return;
      }
      expect(stripControlMarkers(row.text)).toBe(row.visible);
    });
  }

  it('never leaves marker syntax in the shown text of any row outside code', () => {
    for (const row of ROWS) {
      if (row.text.includes('`') || isArtifactRow({ row })) {
        continue;
      }
      const shown = stripControlMarkers(row.text);
      expect(shown, row.label).not.toMatch(/<<|<\/|<$/);
    }
  });

  it('drops a truncated closer left after an unclosed opener', () => {
    expect(stripControlMarkers('Intro.\n<<outcome>>Half a line<</out')).toBe('Intro.');
    expect(stripControlMarkers('Intro.\n<<ctx-question blocking="true">>Which one?<')).toBe(
      'Intro.',
    );
  });

  it('drops a dangling closer of a known name', () => {
    expect(stripControlMarkers('Done.\n<</thread-resolve>>')).toBe('Done.');
    expect(stripControlMarkers('Done.\n<</outcome>>')).toBe('Done.');
  });

  it('keeps a lone angle bracket in prose', () => {
    expect(stripControlMarkers('a < b and c > d')).toBe('a < b and c > d');
  });
});
