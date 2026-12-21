import type { MountId, ResolveThread, SessionId } from '@goodboy/types';
import {
  mountRequestOf,
  sessionMountViews,
  type MountRequestView,
  type MountRowState,
} from '../project-mounts/mountRowModel';
import { storedRequestOf } from '../project-mounts/workRecord/storedRequestOf';

export type LiveThreadsState = Pick<
  MountRowState,
  'mountGithub' | 'mountRequests' | 'sessionMounts' | 'sessionProjectMounts' | 'mountPrLinks'
>;

export type LiveThread = Pick<ResolveThread, 'prNumber' | 'projectId' | 'originKind'>;

type Params<Thread extends LiveThread> = {
  readonly state: LiveThreadsState;
  readonly sessionId: SessionId;
  readonly threads: ReadonlyArray<Thread>;
};

type RequestParams = {
  readonly state: LiveThreadsState;
  readonly mountId: MountId;
};

const requestIn = ({ state, mountId }: RequestParams): MountRequestView | null => {
  const request = mountRequestOf({ state, mountId });
  if (request !== null) {
    return request;
  }
  const storedLink = state.mountPrLinks?.[mountId];
  return storedLink === undefined ? null : storedRequestOf({ link: storedLink });
};

export const liveThreadsOf = <Thread extends LiveThread>({
  state,
  sessionId,
  threads,
}: Params<Thread>): ReadonlyArray<Thread> => {
  const liveRequests = sessionMountViews({ state, sessionId })
    .filter((view) => view.isAttached && view.branch !== '')
    .flatMap((view) => {
      const request = requestIn({ state, mountId: view.id });
      if (request === null || request.state === 'merged' || request.state === 'closed') {
        return [];
      }
      return [{ projectId: view.projectId, number: request.number }];
    });
  return threads.filter((thread) => {
    if (thread.originKind === 'diff_comment' || thread.prNumber == null) {
      return true;
    }
    return liveRequests.some(
      (request) =>
        request.number === thread.prNumber &&
        (thread.projectId == null || thread.projectId === request.projectId),
    );
  });
};
