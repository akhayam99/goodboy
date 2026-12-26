// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorkspaceTraceEntry } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type MeetingId,
  type SessionId,
} from '@goodboy/types';
import { traceOf } from './traceOf';
import { traceSummaryOf } from './traceSummaryOf';

type Request = Extract<WorkspaceTraceEntry, { readonly kind: 'request' }>;

type RequestParams = Pick<Request, 'step' | 'number' | 'atMs'> & Partial<Request>;

const LEDGER = brandId<SessionId>({ value: 'session-ledger' });
const RELAY = brandId<SessionId>({ value: 'session-relay' });

const requestOf = ({ step, number, atMs, ...rest }: RequestParams): Request => ({
  kind: 'request',
  id: `${step}:${number}`,
  sessionId: LEDGER,
  goal: 'Credit every event once',
  title: `Change ${number}`,
  repository: 'harborline/ledger-core',
  isGitlab: false,
  step,
  number,
  atMs,
  ...rest,
});

const stoppedOf = ({
  sessionId,
  atMs,
}: {
  sessionId: SessionId;
  atMs: number;
}): WorkspaceTraceEntry => ({
  kind: 'stopped',
  id: `stopped:${sessionId}`,
  sessionId,
  goal: 'Weekly dependency sweep',
  title: 'Implementer',
  agentId: brandId<AgentId>({ value: 'agent-1' }),
  atMs,
});

const NOTHING = { waitingIds: new Set<string>(), meetings: [], sinceMs: 0 };

describe('traceOf', () => {
  it('says one thing once: a pull request opened and merged since then says merged', () => {
    const rows = traceOf({
      ...NOTHING,
      entries: [
        requestOf({ step: 'opened', number: 318, atMs: 1 }),
        requestOf({ step: 'merged', number: 318, atMs: 3 }),
        requestOf({ step: 'approved', number: 318, atMs: 2 }),
        requestOf({ step: 'opened', number: 318, atMs: 4, repository: 'harborline/notify-relay' }),
        requestOf({ step: 'opened', number: 7, atMs: 5, isGitlab: true, title: '' }),
      ],
    });

    expect(
      rows.map((row) =>
        row.kind === 'request' ? `${row.step} ${row.number} ${row.title}` : row.id,
      ),
    ).toEqual([
      'opened !7 Credit every event once',
      'opened #318 Change 318',
      'merged #318 Change 318',
    ]);
  });

  it('starts with what broke, then the newest', () => {
    const rows = traceOf({
      ...NOTHING,
      entries: [
        requestOf({ step: 'merged', number: 1, atMs: 9 }),
        stoppedOf({ sessionId: RELAY, atMs: 2 }),
        {
          kind: 'report',
          id: 'report:1',
          sessionId: LEDGER,
          goal: '',
          title: 'Why webhooks were slow',
          artifactId: brandId<ArtifactId>({ value: 'report-1' }),
          atMs: 10,
        },
      ],
    });

    expect(rows.map((row) => row.kind)).toEqual(['stopped', 'report', 'request']);
    expect(traceSummaryOf({ rows }).map((part) => part.text)).toEqual([
      '1 merged',
      '1 more done',
      '1 stopped',
    ]);
  });

  it('leaves a run that failed to the block above when it waits for you', () => {
    expect(
      traceOf({
        ...NOTHING,
        waitingIds: new Set<string>([RELAY]),
        entries: [stoppedOf({ sessionId: RELAY, atMs: 2 })],
      }),
    ).toEqual([]);
  });

  it('keeps only the meetings since then', () => {
    const meetingOf = ({ id, startAt }: { id: string; startAt: number }) => ({
      meetingId: brandId<MeetingId>({ value: id }),
      title: id,
      startAt,
      reason: 'no-report' as const,
    });
    const rows = traceOf({
      ...NOTHING,
      sinceMs: 5,
      entries: [],
      meetings: [
        meetingOf({ id: 'Northwind sync', startAt: 6 }),
        meetingOf({ id: 'Old', startAt: 4 }),
      ],
    });

    expect(rows.map((row) => row.title)).toEqual(['Northwind sync']);
    expect(traceSummaryOf({ rows }).map((part) => part.text)).toEqual(['1 done']);
  });
});
