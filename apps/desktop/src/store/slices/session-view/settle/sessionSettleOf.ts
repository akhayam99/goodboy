import {
  isSettledOf,
  msOf,
  settledAtOf,
  type SettleRequest,
  type SettleRequestState,
} from '@goodboy/core/attention';
import type { ResolveThread, SessionId, SessionMountView } from '@goodboy/types';
import type { AppState } from '../../../types';
import { liveThreadsOf, type LiveThread } from '../../resolve/liveThreads/liveThreadsOf';
import { gitlabMountOf } from '../../mount-request/requestOf';
import { sessionMountViews, type MountRowState } from '../../project-mounts/mountRowModel';
import { branchLinkOf } from '../../project-mounts/workRecord/branchLinkOf';
import { branchRequestOf } from '../../project-mounts/workRecord/branchRequestOf';

export type SessionSettleState = Pick<
  MountRowState,
  'mountGithub' | 'mountRequests' | 'sessionMounts' | 'sessionProjectMounts' | 'mountPrLinks'
> &
  Pick<AppState, 'sessionPhaseRuns'> &
  Readonly<{
    sessionResolveThreads?: Readonly<
      Record<string, ReadonlyArray<Pick<ResolveThread, 'state'> & LiveThread>>
    >;
  }>;

export type SessionSettle = Readonly<{
  isSettled: boolean;
  settledAt: number | null;
}>;

type Params = {
  readonly state: SessionSettleState;
  readonly sessionId: SessionId;
};

type MountParams = {
  readonly state: SessionSettleState;
  readonly view: Pick<SessionMountView, 'id' | 'branch'>;
};

const NOT_SETTLED: SessionSettle = { isSettled: false, settledAt: null };

const mergedAtOf = ({ state, view }: MountParams): number | null =>
  msOf({
    value:
      state.mountGithub?.[view.id]?.pr?.mergedAt ??
      gitlabMountOf({ state, mountId: view.id })?.mr?.mergedAt ??
      branchLinkOf({ links: state.mountPrLinks, view })?.mergedAt,
  });

const settleRequestOf = ({ state, view }: MountParams): SettleRequest => {
  const request = branchRequestOf({ state, view });
  if (request === null) {
    return { state: 'unknown', mergedAt: null };
  }
  const kind: SettleRequestState =
    request.state === 'merged' || request.state === 'closed' ? request.state : 'open';
  return { state: kind, mergedAt: kind === 'merged' ? mergedAtOf({ state, view }) : null };
};

export const sessionSettleOf = ({ state, sessionId }: Params): SessionSettle => {
  const requests = sessionMountViews({ state, sessionId })
    .filter((view) => view.branch !== '')
    .map((view) => settleRequestOf({ state, view }));
  if (requests.length === 0) {
    return NOT_SETTLED;
  }
  const threads = liveThreadsOf({
    state,
    sessionId,
    threads: state.sessionResolveThreads?.[sessionId] ?? [],
  });
  const agentStartedAts = (state.sessionPhaseRuns[sessionId] ?? []).flatMap((agent) => {
    const startedAt = msOf({ value: agent.startedAt });
    return startedAt === null ? [] : [startedAt];
  });
  if (!isSettledOf({ requests, threads, agentStartedAts })) {
    return NOT_SETTLED;
  }
  return { isSettled: true, settledAt: settledAtOf({ requests, threads }) };
};
