import type { TeamMarkPress, TeamPerson, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import type { SlackRefusal } from '../../../features/integrations/slack/slackRefusalTypes';
import type { TeamSnapshot } from '../../../features/team/rows/teamSnapshot';
import type { TeamChatTurn } from '../../../features/team/work/teamChatTypes';
import type { TaskMadeParams } from '../../../features/tracker-create/trackerCreateTypes';
import type { TeamAside, TeamDraft, TeamFailure } from './state';

export type TeamWorkspaceParams = {
  readonly workspaceId: WorkspaceId;
};

export type TeamThreadParams = TeamWorkspaceParams & {
  readonly channelId: string;
  readonly threadTs: string;
};

export type StartTeamFeedParams = TeamWorkspaceParams & {
  readonly person: TeamPerson;
  readonly snapshot: TeamSnapshot;
};

export type ApplySlackSnapshotParams = TeamWorkspaceParams & {
  readonly channelId: string;
  readonly snapshot: TeamSnapshot;
};

export type NoteTeamFailureParams = TeamWorkspaceParams & {
  readonly failure: TeamFailure | null;
};

export type TickTeamParams = TeamWorkspaceParams & {
  readonly now: number;
};

type MarkParams = TeamThreadParams & {
  readonly lastTs: string;
};

export type MarkTeamRowParams =
  | (MarkParams & { readonly kind: 'done' })
  | (MarkParams & { readonly kind: 'later'; readonly until: number });

export type SeeTeamRowParams = MarkParams;

export type UndoTeamMarkParams = TeamWorkspaceParams & {
  readonly press: TeamMarkPress;
};

export type TeamReactionParams = TeamThreadParams & {
  readonly messageTs: string;
  readonly name: string;
};

export type TeamReactionRefusedParams = {
  readonly refusal: SlackRefusal | null;
};

export type PressTeamReactionParams = TeamReactionParams & {
  readonly isOn: boolean;
  readonly onRefusal?: (params: TeamReactionRefusedParams) => void;
};

export type WriteTeamReplyParams = TeamThreadParams & {
  readonly text: string | null;
};

export type PutTeamDraftParams = TeamThreadParams &
  Omit<TeamDraft, 'before'> & {
    readonly text: string;
    readonly over: string;
  };

export type TeamTurnParams = TeamThreadParams & {
  readonly turn: TeamChatTurn;
};

export type PutTeamAsideParams = TeamThreadParams & Partial<TeamAside>;

export type NoteTeamTaskParams = TeamThreadParams & Pick<TaskMadeParams, 'task'>;

export type AskTeamDraftParams = TeamThreadParams & {
  readonly goal: string | null;
  readonly turnId?: string;
};

export type NoteTeamOnScreenParams = TeamWorkspaceParams & {
  readonly thread: TeamThreadKey | null;
};

export type LeaveTeamChannelsParams = TeamWorkspaceParams & {
  readonly channelIds: ReadonlyArray<string>;
};
