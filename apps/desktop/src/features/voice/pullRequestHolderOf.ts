import type { MountId, SessionId } from '@goodboy/types';
import { projectById } from '../../store/slices/projects/projectIndex';
import type { AppStore } from '../../store/store';
import { repoKeyOf } from '../commands/resolve/repoKeyOf';
import { sessionPullRequestsOf } from '../commands/resolve/sessionPullRequestsOf';
import type { PullRequestRef } from '../commands/resolvedArgs';

type Params = {
  readonly state: AppStore;
  readonly pullRequest: PullRequestRef;
};

type StateParams = {
  readonly state: AppStore;
};

type Held = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly updatedAt: string | null;
};

export type PullRequestHolder = Held & {
  readonly isOneRepository: boolean;
};

type Index = {
  readonly held: ReadonlyMap<string, Held>;
  readonly hosts: ReadonlyMap<string, ReadonlySet<string>>;
};

type Memo = {
  readonly inputs: ReadonlyArray<unknown>;
  readonly index: Index;
};

type Memos = {
  last: Memo | null;
};

const memos: Memos = { last: null };

const inputsOf = ({ state }: StateParams): ReadonlyArray<unknown> => [
  state.sessions,
  state.projects,
  state.sessionMounts,
  state.sessionProjectMounts,
  state.sessionActiveMount,
  state.sessionActiveProject,
  state.sessionGithub,
  state.mountGithub,
  state.mountRequests,
  state.mountPrLinks,
];

const buildIndex = ({ state }: StateParams): Index => {
  const held = new Map<string, Held>();
  const hosts = new Map<string, Set<string>>();
  for (const session of state.sessions) {
    if (session.deletedAt != null) {
      continue;
    }
    for (const mount of state.sessionMounts[session.id] ?? []) {
      const github = state.mountGithub[mount.id];
      const request = state.mountRequests[mount.id];
      const provider = request?.kind ?? (github === undefined ? null : 'github');
      const host = request?.host ?? github?.host ?? null;
      if (provider === null || host === null) {
        continue;
      }
      const repo = repoKeyOf({
        slug: github?.repository ?? mount.repoSlug,
        name: projectById(state.projects, mount.projectId)?.name ?? null,
      });
      hosts.set(repo, (hosts.get(repo) ?? new Set<string>()).add(`${provider}:${host}`));
    }
    for (const pr of sessionPullRequestsOf({ state, sessionId: session.id })) {
      const key = `${pr.repo}#${pr.number}`;
      if (!held.has(key)) {
        held.set(key, { sessionId: session.id, mountId: pr.mountId, updatedAt: pr.updatedAt });
      }
    }
  }
  return { held, hosts };
};

const indexOf = ({ state }: StateParams): Index => {
  const inputs = inputsOf({ state });
  const { last } = memos;
  if (last !== null && last.inputs.every((input, at) => input === inputs[at])) {
    return last.index;
  }
  const index = buildIndex({ state });
  memos.last = { inputs, index };
  return index;
};

export const pullRequestHolderOf = ({ state, pullRequest }: Params): PullRequestHolder | null => {
  const index = indexOf({ state });
  const found = index.held.get(`${pullRequest.repo}#${pullRequest.number}`);
  if (found === undefined) {
    return null;
  }
  return { ...found, isOneRepository: (index.hosts.get(pullRequest.repo)?.size ?? 0) <= 1 };
};
