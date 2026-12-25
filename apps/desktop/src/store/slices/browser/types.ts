import type { ProjectId, SessionId, WorkspaceId } from '@goodboy/types';

export type { GetFn } from '../../slice-types';

export type BrowserTab = {
  readonly id: string;
  readonly sessionId: SessionId | null;
  readonly projectId: ProjectId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly url: string;
  readonly title: string;
  readonly position: number;
  readonly createdAt: number;
  readonly updatedAt: number;
};

export type TabOwner =
  | { readonly kind: 'session'; readonly sessionId: SessionId }
  | { readonly kind: 'project'; readonly projectId: ProjectId }
  | { readonly kind: 'workspace'; readonly workspaceId: WorkspaceId };

export type TabCloseFailure = {
  readonly tabId: string;
  readonly reason: string;
};

export type SessionClosed = {
  readonly closed: number;
  readonly failed: ReadonlyArray<TabCloseFailure>;
};

export type ClosedBrowserTab = {
  readonly url: string;
  readonly title: string;
};

export type BrowserVisitEnd = 'archived' | 'deleted' | 'closed';

export type BrowserVisitedTab = {
  readonly ownerSessionId: SessionId;
  readonly tabId: string;
  readonly ownerTitle: string;
  readonly end: BrowserVisitEnd | null;
};

export type BrowserTabListAsk = {
  readonly words: string;
};

export type TabIdParams = {
  readonly tabId: string;
};

export type VisitTabParams = {
  readonly hostSessionId: SessionId;
  readonly ownerSessionId: SessionId;
  readonly tabId: string;
};

export type SessionTabParams = {
  readonly sessionId: SessionId;
  readonly tabId: string;
};

export type CloseTabParams = SessionTabParams & {
  readonly returnToId?: string | null;
};

export type LiveTabParams = SessionTabParams & {
  readonly liveId: string;
};

export type OpenTabParams = SessionTabParams & {
  readonly url: string;
  readonly title: string;
};

export type ReorderTabsParams = {
  readonly sessionId: SessionId;
  readonly ids: ReadonlyArray<string>;
};

export type PinTabParams = SessionTabParams & {
  readonly projectId: ProjectId;
};

export type SessionParams = {
  readonly sessionId: SessionId;
};

export type CloseSessionTabsParams = SessionParams & {
  readonly end?: BrowserVisitEnd;
};

export type AskTabListParams = SessionParams & {
  readonly words: string;
};

export type WorkspaceParams = {
  readonly workspaceId: WorkspaceId;
};

export type ProjectParams = {
  readonly projectId: ProjectId;
};

export type DevicePresetId = 'desktop' | 'tablet' | 'phone';

export type DevicePresetParams = {
  readonly tabId: string;
  readonly preset: DevicePresetId;
};
