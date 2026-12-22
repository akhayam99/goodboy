import type { MountId, ProjectId, SessionId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { mountInFrontOf } from './mountInFrontOf';
import { repoKeyOf } from './repoKeyOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type AddParams = {
  readonly found: Map<string, SessionPullRequest>;
  readonly pr: SessionPullRequest;
};

type ProjectNameParams = {
  readonly state: AppStore;
  readonly projectId: ProjectId | null | undefined;
};

export type SessionPullRequest = {
  readonly repo: string;
  readonly mountId: MountId | null;
  readonly number: number;
  readonly title: string;
  readonly headBranch: string;
  readonly updatedAt: string | null;
};

const addOnce = ({ found, pr }: AddParams): void => {
  const key = `${pr.repo}#${pr.number}`;
  if (!found.has(key)) {
    found.set(key, pr);
  }
};

const mountProjectNameOf = ({ state, projectId }: ProjectNameParams): string | null =>
  projectById(state.projects, projectId)?.name ?? null;

export const sessionPullRequestsOf = ({
  state,
  sessionId,
}: Params): ReadonlyArray<SessionPullRequest> => {
  const found = new Map<string, SessionPullRequest>();
  const mounts = state.sessionMounts[sessionId] ?? [];
  for (const mount of mounts) {
    const projectName = mountProjectNameOf({ state, projectId: mount.projectId });
    const github = state.mountGithub[mount.id];
    const repo = repoKeyOf({ slug: github?.repository ?? mount.repoSlug, name: projectName });
    for (const pr of github?.prs ?? []) {
      addOnce({
        found,
        pr: {
          repo,
          mountId: mount.id,
          number: pr.number,
          title: pr.title,
          headBranch: pr.headBranch,
          updatedAt: pr.updatedAt,
        },
      });
    }
    for (const link of Object.values(state.mountPrLinks)) {
      if (link.mountId === mount.id) {
        addOnce({
          found,
          pr: {
            repo: repoKeyOf({ slug: link.repoSlug, name: repo }),
            mountId: mount.id,
            number: link.prNumber,
            title: '',
            headBranch: link.headBranch,
            updatedAt: link.updatedAt,
          },
        });
      }
    }
  }
  const sessionPr = state.sessionGithub[sessionId]?.pr ?? null;
  const activeId = mountInFrontOf({ state, sessionId });
  const active = mounts.find((mount) => mount.id === activeId) ?? mounts[0];
  if (sessionPr !== null) {
    addOnce({
      found,
      pr: {
        repo: repoKeyOf({
          slug: active?.repoSlug ?? null,
          name: mountProjectNameOf({ state, projectId: active?.projectId }),
        }),
        mountId: null,
        number: sessionPr.number,
        title: sessionPr.title,
        headBranch: sessionPr.headBranch,
        updatedAt: sessionPr.updatedAt,
      },
    });
  }
  return [...found.values()];
};
