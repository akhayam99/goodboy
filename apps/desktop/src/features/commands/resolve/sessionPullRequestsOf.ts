import type { ProjectId, SessionId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { repoNameOf } from './repoNameOf';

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
    const repo = repoNameOf({ slug: github?.repository ?? mount.repoSlug, name: projectName });
    for (const pr of github?.prs ?? []) {
      addOnce({
        found,
        pr: {
          repo,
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
            repo: repoNameOf({ slug: link.repoSlug, name: repo }),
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
  const first = mounts[0];
  if (sessionPr !== null) {
    addOnce({
      found,
      pr: {
        repo: repoNameOf({
          slug: first?.repoSlug ?? null,
          name: mountProjectNameOf({ state, projectId: first?.projectId }),
        }),
        number: sessionPr.number,
        title: sessionPr.title,
        headBranch: sessionPr.headBranch,
        updatedAt: sessionPr.updatedAt,
      },
    });
  }
  return [...found.values()];
};
