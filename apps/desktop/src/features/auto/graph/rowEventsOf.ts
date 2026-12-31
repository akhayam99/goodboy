import { plainSentenceOf } from '../../session/work/plainSentenceOf';
import { countNoun } from '../../../shared/utils/countNoun';
import { agentPartOf } from './agentPartOf';
import type { AgentEvent, AgentEventTone } from './agentEventTypes';
import { failoverOf } from './failoverOf';
import { requestIndexOf } from './requestIndexOf';
import type { RunGraphMade, RunGraphRow } from './runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
  readonly boundaries: ReadonlyArray<number>;
};

const VERDICT_TONE = {
  not_ok: 'bad',
  blocked: 'warn',
} as const satisfies Record<string, AgentEventTone>;

const VERDICT_WORDS = {
  not_ok: 'said not ok',
  blocked: 'said it is blocked',
} as const;

type PushParams = Readonly<{ made: Pick<RunGraphMade, 'isPushed' | 'isInFolder'> }>;

const pushWordsOf = ({ made }: PushParams): string => {
  if (made.isInFolder === true) {
    return '';
  }
  return made.isPushed ? ' and pushed them' : ', not pushed';
};

export const rowEventsOf = ({ row, boundaries }: Params): ReadonlyArray<AgentEvent> => {
  const subject = agentPartOf({ row });
  const base = {
    subjectKey: row.key,
    subjectAgentId: row.agentId,
    otherAgentIds: [],
  } as const;
  const doneAt = row.settledAt ?? row.createdAt;
  const events: Array<AgentEvent> = [];
  if (row.kind === 'refusal' && row.refusal !== null) {
    events.push({
      ...base,
      key: `${row.key}:refused`,
      kind: 'refused',
      atMs: row.createdAt,
      tone: 'bad',
      requestIndex: row.requestIndex,
      parts: [subject, { kind: 'text', text: `was refused: ${row.refusal.reason}` }],
      detail: { kind: 'reason', reason: row.refusal.reason },
    });
    return events;
  }
  for (const note of row.notes) {
    events.push({
      ...base,
      key: `${row.key}:refused:${note.atMs}`,
      kind: 'refused',
      atMs: note.atMs,
      tone: 'warn',
      requestIndex: requestIndexOf({ boundaries, at: note.atMs }),
      parts: [subject, { kind: 'text', text: `was refused first: ${note.reason}` }],
      detail: { kind: 'reason', reason: note.reason },
    });
  }
  const made = row.story.made;
  if (made.changedFileCount > 0) {
    const totals = made.changedTotals;
    const sizeWords = totals === null ? '' : ` (+${totals.added} -${totals.removed})`;
    const pushWords = pushWordsOf({ made });
    events.push({
      ...base,
      key: `${row.key}:changed`,
      kind: 'changed_files',
      atMs: doneAt,
      tone: made.isPushed ? 'ok' : 'neutral',
      requestIndex: requestIndexOf({ boundaries, at: doneAt }),
      parts: [
        subject,
        {
          kind: 'text',
          text: `changed ${countNoun({ count: made.changedFileCount, one: 'file' })}${sizeWords}${pushWords}`,
        },
      ],
      detail: {
        kind: 'changed_files',
        fileCount: made.changedFileCount,
        totals,
        isPushed: made.isPushed,
      },
    });
  }
  const verdict = row.story.verdict;
  if (verdict !== null && verdict !== 'ok') {
    const why = (plainSentenceOf({ text: row.story.firstLine ?? '' }) ?? [])
      .map((part) => part.text)
      .join('');
    const words = VERDICT_WORDS[verdict];
    events.push({
      ...base,
      key: `${row.key}:verdict`,
      kind: 'verdict',
      atMs: doneAt,
      tone: VERDICT_TONE[verdict],
      requestIndex: requestIndexOf({ boundaries, at: doneAt }),
      parts: [subject, { kind: 'text', text: why === '' ? words : `${words}: ${why}` }],
      detail: { kind: 'verdict', verdict },
    });
  }
  if (made.questionCount > 0) {
    events.push({
      ...base,
      key: `${row.key}:asked`,
      kind: 'asked_you',
      atMs: doneAt,
      tone: 'warn',
      requestIndex: requestIndexOf({ boundaries, at: doneAt }),
      parts: [
        subject,
        {
          kind: 'text',
          text: `asked you ${countNoun({ count: made.questionCount, one: 'question' })}`,
        },
      ],
      detail: { kind: 'questions', count: made.questionCount },
    });
  }
  for (const attempt of row.story.tries) {
    for (const [index, line] of attempt.failovers.entries()) {
      const moved = failoverOf({ line });
      const atMs = attempt.settledAtMs ?? attempt.atMs;
      const routeWords =
        moved.from === null || moved.to === null
          ? 'moved to another model'
          : `moved from ${moved.from} to ${moved.to}`;
      events.push({
        ...base,
        key: `${row.key}:moved:${attempt.delegationId}:${index}`,
        kind: 'moved',
        atMs,
        tone: 'warn',
        requestIndex: requestIndexOf({ boundaries, at: atMs }),
        parts: [
          subject,
          {
            kind: 'text',
            text:
              moved.from === null || moved.reason === null
                ? routeWords
                : `${routeWords}: ${moved.reason}`,
          },
        ],
        detail: { kind: 'moved', from: moved.from, to: moved.to, reason: moved.reason },
      });
    }
  }
  return events;
};
