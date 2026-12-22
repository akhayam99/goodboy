import type { ProjectId, SessionId } from '@goodboy/types';
import type { InboxRecord, InboxState } from '../../../../../features/inbox/types';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';

type Params = {
  readonly identifier: string;
  readonly title: string;
  readonly state: InboxState;
  readonly stateLabel: string;
  readonly day: number;
  readonly sessionId: SessionId | null;
  readonly projectId: ProjectId;
};

const recordOf = ({
  identifier,
  title,
  state,
  stateLabel,
  day,
  sessionId,
  projectId,
}: Params): InboxRecord => {
  const url = `https://linear.app/northwind/issue/${identifier}`;
  const id = identifier.toLowerCase();
  const updatedAt = workDayAt({ day });
  return {
    key: `linear:${id}`,
    provider: 'linear',
    kind: 'issue',
    identifier,
    title,
    state,
    stateLabel,
    updatedAt,
    url,
    context: '',
    projectIds: [projectId],
    linkedSessionId: sessionId,
    payload: {
      provider: 'linear',
      kind: 'issue',
      sessionId,
      issue: {
        id,
        identifier,
        title,
        description: null,
        url,
        state: { name: stateLabel, type: state === 'done' ? 'completed' : 'started' },
        team: { key: identifier.split('-')[0] ?? 'NW' },
        assignee: { name: 'Robin Hale' },
        updatedAt,
      },
    },
  };
};

export const workRecords: WorldBuilder = ({ fx, commandId }) => {
  if (!commandId.startsWith('record.')) {
    return null;
  }
  const records = [
    recordOf({
      identifier: 'NW-42',
      title: 'New appointments card',
      state: 'active',
      stateLabel: 'In Progress',
      day: 15,
      sessionId: fx.s2.id,
      projectId: fx.payments.id,
    }),
    recordOf({
      identifier: 'NW-43',
      title: 'Export payouts to Cascadia',
      state: 'open',
      stateLabel: 'Todo',
      day: 14,
      sessionId: fx.s3.id,
      projectId: fx.notify.id,
    }),
    recordOf({
      identifier: 'NW-44',
      title: 'Archive old Acme invoices',
      state: 'done',
      stateLabel: 'Done',
      day: 9,
      sessionId: null,
      projectId: fx.ledger.id,
    }),
    recordOf({
      identifier: 'LIN-142',
      title: 'Backfill settlement totals',
      state: 'open',
      stateLabel: 'Todo',
      day: 13,
      sessionId: null,
      projectId: fx.ledger.id,
    }),
  ];
  return workCaseWorld({
    state: {
      inboxRecordIndex: { [fx.workspace.id]: records },
      starredIssues: { [fx.workspace.id]: [] },
    },
  });
};
