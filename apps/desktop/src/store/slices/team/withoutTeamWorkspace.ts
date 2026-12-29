import type { WorkspaceId } from '@goodboy/types';
import type { TeamState } from './state';

type Params = {
  readonly state: TeamState;
  readonly workspaceId: WorkspaceId;
};

type RecordParams<Value> = {
  readonly record: Readonly<Partial<Record<string, Value>>>;
  readonly workspaceId: WorkspaceId;
};

const others = <Value>({
  record,
  workspaceId,
}: RecordParams<Value>): Readonly<Partial<Record<string, Value>>> =>
  Object.fromEntries(
    Object.entries(record).filter(
      ([key]) => key !== workspaceId && !key.startsWith(`${workspaceId}:`),
    ),
  );

export const withoutTeamWorkspace = ({ state, workspaceId }: Params): TeamState => ({
  teamFeeds: others({ record: state.teamFeeds, workspaceId }),
  teamFailures: others({ record: state.teamFailures, workspaceId }),
  teamLooks: others({ record: state.teamLooks, workspaceId }),
  teamReplies: others({ record: state.teamReplies, workspaceId }),
  teamReactions: others({ record: state.teamReactions, workspaceId }),
});
