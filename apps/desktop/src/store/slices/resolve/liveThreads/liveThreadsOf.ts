import type { ProjectId, ResolveThread, SessionId } from '@goodboy/types';
import { sessionMountViews, type MountRowState } from '../../project-mounts/mountRowModel';
import { branchRequestOf } from '../../project-mounts/workRecord/branchRequestOf';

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
      const request = branchRequestOf({ state, view });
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
