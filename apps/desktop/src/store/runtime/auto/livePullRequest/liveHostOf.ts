import type { PullRequestPort } from '@goodboy/core/review-source';
import { brandId, type MountId, type PullRequestView, type SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store';
import { sessionMountTargets } from '../../../slices/project-mounts/mountRequests';
import { mountRequestHostOf } from '../../../slices/review-source/mountRequestHostOf';
import { pullRequestPortFor } from '../../../slices/review-source/pullRequestPortFor';
import { refreshMountRequests } from '../../../slices/review-source/refreshMountRequests';
import { sessionById } from '../../../slices/sessions/sessionIndex';

export type LiveView = Pick<
  PullRequestView,
  'number' | 'url' | 'title' | 'body' | 'state' | 'headSha'
>;

export type LivePort = Pick<PullRequestPort, 'updateTitle' | 'updateBody'> &
  Readonly<{ read: () => Promise<LiveView> }>;

export type LiveHost = Readonly<{
  refresh: () => Promise<void>;
  port: () => LivePort | null;
}>;

type Params = Readonly<{
  getState: () => AppStore;
  sessionId: SessionId;
  mountId: string;
}>;

export const liveHostOf = ({ getState, sessionId, mountId }: Params): LiveHost | null => {
  const id = brandId<MountId>({ value: mountId });
  const before = getState();
  const session = sessionById(before.sessions, sessionId);
  const target = sessionMountTargets({ state: before, sessionId }).find(
    (candidate) => candidate.id === id,
  );
  if (session === undefined || target === undefined) {
    return null;
  }
  const host = mountRequestHostOf({
    state: before,
    workspaceId: session.workspaceId,
    mount: target,
  });
  return {
    refresh: () =>
      refreshMountRequests({
        get: getState,
        host,
        sessionId,
        options: { force: true, mountId: id },
      }),
    port: () => pullRequestPortFor({ get: getState, sessionId, mountId: id, host }),
  };
};
