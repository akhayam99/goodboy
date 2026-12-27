import type { WorkspaceTraceEntry } from '@goodboy/db';
import type { ArtifactId, MeetingId, SessionId } from '@goodboy/types';
import type { TranscriptToFinish } from '../reads/transcriptsToFinishOf';

type RowBase = Readonly<{
  id: string;
  atMs: number;
  title: string;
}>;

export type TraceRow =
  | (RowBase &
      Readonly<{
        kind: 'request';
        step: 'opened' | 'approved' | 'merged' | 'closed';
        number: string;
        sessionId: SessionId;
      }>)
  | (RowBase & Readonly<{ kind: 'stopped'; sessionId: SessionId }>)
  | (RowBase & Readonly<{ kind: 'report'; sessionId: SessionId; artifactId: ArtifactId }>)
  | (RowBase &
      Readonly<{ kind: 'meeting'; meetingId: MeetingId; reason: TranscriptToFinish['reason'] }>);

type Params = {
  readonly entries: ReadonlyArray<WorkspaceTraceEntry>;
  readonly waitingIds: ReadonlySet<string>;
  readonly meetings: ReadonlyArray<TranscriptToFinish>;
  readonly sinceMs: number;
};

type RequestEntry = Extract<WorkspaceTraceEntry, { readonly kind: 'request' }>;

type EntryParams = {
  readonly entry: RequestEntry;
};

const STEP_RANK = { opened: 0, approved: 1, closed: 2, merged: 3 } as const satisfies Record<
  RequestEntry['step'],
  number
>;

const requestKeyOf = ({ entry }: EntryParams): string =>
  `${entry.repository ?? entry.sessionId}:${entry.number}`;

type RequestsParams = Pick<Params, 'entries'>;

const lastStepsOf = ({ entries }: RequestsParams): ReadonlyArray<RequestEntry> => {
  const last = new Map<string, RequestEntry>();
  for (const entry of entries) {
    if (entry.kind !== 'request') {
      continue;
    }
    const key = requestKeyOf({ entry });
    const known = last.get(key);
    if (known === undefined || STEP_RANK[entry.step] > STEP_RANK[known.step]) {
      last.set(key, entry);
    }
  }
  return [...last.values()];
};

type RowParams = {
  readonly row: TraceRow;
};

const isBroken = ({ row }: RowParams): boolean =>
  row.kind === 'stopped' || (row.kind === 'meeting' && row.reason === 'failed');

export const traceOf = ({
  entries,
  waitingIds,
  meetings,
  sinceMs,
}: Params): ReadonlyArray<TraceRow> => {
  const requests = lastStepsOf({ entries }).map((entry): TraceRow => ({
    kind: 'request',
    id: entry.id,
    atMs: entry.atMs,
    title: entry.title === '' ? entry.goal : entry.title,
    step: entry.step,
    number: `${entry.isGitlab ? '!' : '#'}${entry.number}`,
    sessionId: entry.sessionId,
  }));
  const others = entries.flatMap((entry): ReadonlyArray<TraceRow> => {
    const { id, atMs, sessionId } = entry;
    if (entry.kind === 'report') {
      return [
        { kind: 'report', id, atMs, sessionId, title: entry.title, artifactId: entry.artifactId },
      ];
    }
    return entry.kind === 'stopped' && !waitingIds.has(sessionId)
      ? [{ kind: 'stopped', id, atMs, sessionId, title: entry.goal }]
      : [];
  });
  const written = meetings
    .filter((meeting) => meeting.startAt >= sinceMs)
    .map((meeting): TraceRow => ({
      kind: 'meeting',
      id: `meeting:${meeting.meetingId}`,
      atMs: meeting.startAt,
      title: meeting.title,
      meetingId: meeting.meetingId,
      reason: meeting.reason,
    }));
  return [...requests, ...others, ...written].sort((left, right) => {
    const broken = Number(isBroken({ row: right })) - Number(isBroken({ row: left }));
    return broken === 0 ? right.atMs - left.atMs : broken;
  });
};
