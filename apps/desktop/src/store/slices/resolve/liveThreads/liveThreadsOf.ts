import type { MountId, ProjectId, ResolveThread, SessionId } from '@goodboy/types';
import {
  mountRequestOf,
  sessionMountViews,
  type MountRequestView,
  type MountRowState,
} from '../../project-mounts/mountRowModel';
import { storedRequestOf } from '../../project-mounts/workRecord/storedRequestOf';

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

type Holder = {
  readonly projectId: ProjectId;
  readonly number: number;
  readonly isLive: boolean;
};

export const liveThreadsOf = <Thread extends LiveThread>({
  state,
  sessionId,
  threads,
}: Params<Thread>): ReadonlyArray<Thread> => {
  if (threads.length === 0) {
    return threads;
  }
  const holders = sessionMountViews({ state, sessionId })
    .filter((view) => view.branch !== '')
    .flatMap((view): ReadonlyArray<Holder> => {
      const request = requestIn({ state, mountId: view.id });
      if (request === null) {
        return [];
      }
      const isOpen = request.state !== 'merged' && request.state !== 'closed';
      return [
        { projectId: view.projectId, number: request.number, isLive: view.isAttached && isOpen },
      ];
    });
  const live = threads.filter((thread) => {
    if (thread.originKind === 'diff_comment' || thread.prNumber == null) {
      return true;
    }
    const known = holders.filter(
      (holder) =>
        holder.number === thread.prNumber &&
        (thread.projectId == null || thread.projectId === holder.projectId),
    );
    return known.length === 0 || known.some((holder) => holder.isLive);
  });
  return live.length === threads.length ? threads : live;
};
