import type { SessionId, WorkspaceId } from '@goodboy/types';
import { readFailedCaptureIds } from '../../../store/slices/meetings/readFailedCaptureIds';
import { readMeetingList } from '../../../store/slices/meetings/readMeetingList';
import { readWorkspaceTrace } from '../../../store/slices/workspaces/readWorkspaceTrace';
import { traceOf, type TraceRow } from '../model/traceOf';
import { transcriptsToFinishOf } from './transcriptsToFinishOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number;
  readonly waitingIds: ReadonlySet<SessionId>;
  readonly limit: number;
};

export const readHappened = async ({
  workspaceId,
  sinceMs,
  waitingIds,
  limit,
}: Params): Promise<ReadonlyArray<TraceRow>> => {
  const [entries, list, failed] = await Promise.all([
    readWorkspaceTrace({ workspaceId, sinceMs }),
    readMeetingList(),
    readFailedCaptureIds(),
  ]);
  const { rows } = transcriptsToFinishOf({
    states: list.states,
    failedIds: new Set(failed),
    limit,
  });
  return traceOf({ entries, waitingIds, meetings: rows, sinceMs });
};
