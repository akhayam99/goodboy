import type {
  AgentId,
  DiffCommentAnchor,
  DiffCommentSide,
  FileDiff,
  SessionId,
} from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import type { ChangeGroup } from '../../lib/changeGroupsOf';
import type { DiffUnit } from '../../lib/diffStepsOf';
import type { ViewedState } from '../../lib/reviewedFiles';

type DiffThreadSource = 'note' | 'host';

type DiffThreadReply = {
  readonly id: string;
  readonly author: string;
  readonly body: string;
};

export type DiffThreadFixTarget = {
  readonly sessionId: SessionId;
  readonly threadId: string;
};

export type WaitingResult = 'fix' | 'answer' | 'question' | 'failed';

export type ThreadWork = {
  readonly agentId: AgentId | null;
  readonly isQueued: boolean;
};

export type DiffThreadHost = 'github' | 'gitlab' | 'bitbucket';

export type DiffThread = {
  readonly id: string;
  readonly filePath: string;
  readonly anchor: DiffCommentAnchor | null;
  readonly body: string;
  readonly tone: Tone;
  readonly author: string;
  readonly authorAvatarUrl?: string | null;
  readonly isAgent: boolean;
  readonly source: DiffThreadSource;
  readonly host: DiffThreadHost | null;
  readonly kindLabel?: string;
  readonly replies?: ReadonlyArray<DiffThreadReply>;
  readonly canReply?: boolean;
  readonly canResolve?: boolean;
  readonly createdAt: string;
  readonly statusLabel: string;
  readonly isResolved: boolean;
  readonly isOutdated?: boolean;
  readonly fixTarget?: DiffThreadFixTarget;
  readonly hasResult?: boolean;
  readonly waiting?: WaitingResult | null;
  readonly work?: ThreadWork | null;
  readonly error?: string | null;
  readonly canEdit: boolean;
  readonly canReopen: boolean;
  readonly canUndo?: boolean;
  readonly canDelete?: boolean;
  readonly canRestore?: boolean;
};

export type DiffThreadTarget = {
  readonly threadId: string;
};

export type DiffPlace = {
  readonly path: string;
  readonly line: number | null;
};

export type DiffReveal = {
  readonly path: string;
  readonly threadId: string | null;
  readonly line: number | null;
  readonly spot?: string;
};

export type DiffComments = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly submitLabel: string;
  readonly composerLabel: string;
  readonly allowFileLevel: boolean;
  readonly isReadOnly?: boolean;
  readonly fileComposer?: { readonly label: string; readonly submitLabel: string };
  readonly onSubmit: (
    filePath: string,
    anchor: DiffCommentAnchor | null,
    body: string,
  ) => Promise<void>;
  readonly hasPreview?: boolean;
  readonly onFixNow?: DiffComments['onSubmit'];
  readonly onEdit?: (id: string, body: string) => Promise<void>;
  readonly onReopen?: (id: string) => void;
  readonly onUndoFix?: (target: DiffThreadFixTarget) => Promise<void>;
  readonly onDelete?: (id: string) => void;
  readonly onReply?: (id: string, body: string) => Promise<void>;
  readonly onResolve?: (id: string) => Promise<void>;
  readonly onOpenInComments?: (id: string) => void;
  readonly allPaths?: ReadonlyArray<string> | null;
  readonly onGoToComment?: (target: DiffThreadTarget) => void;
  readonly onShowInDiff?: (place: DiffPlace) => void;
  readonly hasDiffPlace?: (place: DiffPlace) => boolean;
};

type ReadSinceParams = {
  readonly file: FileDiff;
};

export type SinceMark = {
  readonly at: number | null;
  readonly isKept: boolean;
  readonly read: (params: ReadSinceParams) => Promise<FileDiff | null>;
};

export type ToggleAllParams = {
  readonly files: ReadonlyArray<Pick<FileDiff, 'path'>>;
  readonly isViewed: boolean;
};

export type DiffViewed = {
  readonly stateOf: (file: FileDiff) => ViewedState;
  readonly onToggle: (file: FileDiff, next: boolean) => void;
  readonly onToggleAll?: (params: ToggleAllParams) => void;
  readonly sinceOf?: (file: FileDiff) => SinceMark | null;
};

type GroupIdParams = {
  readonly id: string;
};

export type DiffGroups = {
  readonly units: ReadonlyMap<string, DiffUnit>;
  readonly openAt: ReadonlyMap<string, ChangeGroup>;
  readonly openIds: ReadonlySet<string>;
  readonly onToggleOpen: (params: GroupIdParams) => void;
};

export type DiffFileRestore = {
  readonly base: string;
  readonly run: (file: FileDiff) => void;
};

export type DiffFileActions = {
  readonly onOpenInEditor?: (place: DiffPlace) => void;
  readonly onShowWhole?: (file: FileDiff) => void;
  readonly restore?: DiffFileRestore | null;
};

export type DiffBodyState = 'loaded' | 'pending' | 'failed';

export type DiffBodyTarget = {
  readonly path: string;
};

export type DiffPatchRead = 'reading' | 'failed' | 'read';

export type DiffBodies = {
  readonly wholePatch: string | null;
  readonly patchRead: DiffPatchRead;
  readonly stateOf: (target: DiffBodyTarget) => DiffBodyState;
  readonly request: (target: DiffBodyTarget) => void;
  readonly retry: (target: DiffBodyTarget) => void;
};

export type Drag = {
  readonly side: DiffCommentSide;
  readonly start: number;
  readonly end: number;
};

export type Composer =
  { readonly kind: 'line'; readonly anchor: DiffCommentAnchor } | { readonly kind: 'file' };
