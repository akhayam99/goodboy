import type {
  BitbucketIntegrationConfig,
  JiraIntegrationConfig,
  Project,
  ProjectSentryLink,
  WorkspaceId,
} from '@goodboy/types';
import type { LinkedSessionIndex } from '../../inbox/attachLinkedSession';
import type { InboxProvider, InboxRecord } from '../../inbox/types';
import type { LookupFailure } from '../../integrations/issueCode/classifyLookupError';

export type TaskStateAsk = 'open' | 'done' | 'all';

export type TaskWhose = 'mine' | 'all';

export type TaskPhrase = {
  readonly said: ReadonlyArray<string>;
  readonly stems: ReadonlyArray<string>;
  readonly joined: string;
};

export type TaskAsk = {
  readonly phrases: ReadonlyArray<TaskPhrase>;
  readonly code: string | null;
  readonly tracker: string;
  readonly project: ReadonlyArray<string>;
  readonly state: TaskStateAsk;
  readonly whose: TaskWhose | null;
  readonly isHeldOnly?: boolean;
};

export type TaskScope = {
  readonly workspaceId: WorkspaceId;
  readonly connected: ReadonlyArray<InboxProvider>;
  readonly projects: ReadonlyArray<Project>;
  readonly allProjects: ReadonlyArray<Project>;
  readonly links: ReadonlyArray<ProjectSentryLink>;
  readonly gitlabHost: string | null;
  readonly jira: JiraIntegrationConfig | null;
  readonly bitbucket: BitbucketIntegrationConfig | null;
  readonly sentryProjects: ReadonlyArray<string>;
  readonly hasUnreadLinks: boolean;
  readonly hasNamedProject: boolean;
  readonly linked: LinkedSessionIndex;
};

export type HostParams = {
  readonly scope: TaskScope;
  readonly ask: TaskAsk;
  readonly isMine: boolean;
  readonly timeUp: Promise<void>;
};

export type HostRead = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly isPartial: boolean;
  readonly unread: TrackerFailure | null;
};

export type TrackerFailure = LookupFailure | 'no-place' | 'no-person';

export type TrackerRead = {
  readonly provider: InboxProvider;
  readonly heldCount: number;
  readonly isHeldPartial: boolean;
  readonly isHeldMineOnly: boolean;
  readonly isProjectUnread: boolean;
  readonly hostCount: number | null;
  readonly isHostPartial: boolean;
  readonly failure: TrackerFailure | null;
};

export type TrackerAside = {
  readonly provider: InboxProvider;
  readonly count: number;
};

export type TaskFind = {
  readonly rows: ReadonlyArray<InboxRecord>;
  readonly nearest: ReadonlyArray<InboxRecord>;
  readonly trackers: ReadonlyArray<TrackerRead>;
  readonly aside: ReadonlyArray<TrackerAside>;
  readonly connected: ReadonlyArray<InboxProvider>;
  readonly isTrackerThere: boolean;
  readonly readAt: number | null;
};

export type FoundTasks = TaskFind & {
  readonly foundAt: number;
  readonly total: number;
};

export type TaskComment = {
  readonly who: string;
  readonly text: string;
  readonly at: string;
};

export type TaskRead = {
  readonly comments: ReadonlyArray<TaskComment>;
  readonly stack: ReadonlyArray<string>;
  readonly failure: TrackerFailure | null;
};
