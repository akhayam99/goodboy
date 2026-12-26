import type { Project, SessionId, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { projectPathFromRemoteUrl } from '../../../shared/utils/remoteHost';
import { useAppStore } from '../../../store';
import { branchPlace } from '../../../store/slices/navigation/place';
import { branchLandingTabOf } from '../../branch/branchLandingTab';
import { ghInboxPullRequests } from '../../integrations/github/github';
import { goalFromPullRequest } from '../../integrations/github/githubGoalFromPullRequest';
import { githubPullRequestCandidate } from '../../integrations/issueCandidateOf';
import type { MailViewRow } from '../view/mailViewTypes';
import { isPrivateMail } from './isPrivateMail';
import { MAIL_PRIVATE_LINE } from './MAIL_PRIVATE_LINE';
import { mailProjectsOf } from './mailProjectsOf';
import type { MailWorkResult } from './mailWorkTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly row: MailViewRow;
};

type ProjectParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly repo: string;
};

const REQUEST_KEY = /^code:github:([\w.-]{1,100}\/[\w.-]{1,100})#(\d{1,9})$/;
const NOT_A_REQUEST = 'Only a GitHub pull request can be reviewed from a mail.';
const NO_PROJECT = 'No project of this workspace is that repository.';
const NOT_OPEN = "This pull request isn't open or isn't waiting for your review.";

const projectOfRepo = ({ projects, repo }: ProjectParams): Project | null =>
  new Map(
    projects.map((project) => [
      projectPathFromRemoteUrl(project.remoteUrl ?? null)?.toLowerCase(),
      project,
    ]),
  ).get(repo.toLowerCase()) ?? null;

export const openMailReview = async ({
  workspaceId,
  row,
}: Params): Promise<MailWorkResult<{ readonly sessionId: SessionId }>> => {
  if (row.kind === 'private' || row.mails.some((message) => isPrivateMail({ message }))) {
    return { isOk: false, message: MAIL_PRIVATE_LINE };
  }
  const found = REQUEST_KEY.exec(row.key);
  if (row.kind !== 'code' || found === null) {
    return { isOk: false, message: NOT_A_REQUEST };
  }
  const [, repo = '', number = ''] = found;
  try {
    const project = projectOfRepo({ projects: await mailProjectsOf({ workspaceId }), repo });
    if (project === null) {
      return { isOk: false, message: NO_PROJECT };
    }
    const requests = await ghInboxPullRequests(repo, { cwd: project.rootPath, workspaceId });
    const request = requests.find(({ pr }) => pr.number === Number(number));
    if (request === undefined) {
      return { isOk: false, message: NOT_OPEN };
    }
    const { pr } = request;
    const candidate = githubPullRequestCandidate(pr);
    const state = useAppStore.getState();
    const session = await state.startSessionFromDraft({
      workspaceId,
      start: {
        kind: 'task',
        candidates: [candidate],
        title: `Review ${candidate.identifier}: ${pr.title}`,
        goal: goalFromPullRequest({ pr }),
        then: { kind: 'agent', agentKind: 'pr-reviewer', prompt: '', routing: null },
        checkout: { existingBranch: pr.headBranch, fallbackRef: `pull/${pr.number}/head` },
        mount: { projectId: project.id, reason: 'the pull request is in this repository' },
      },
    });
    state.navigate({
      to: branchPlace({ sessionId: session.id, tab: branchLandingTabOf({ deepLink: 'pr' }) }),
    });
    return { isOk: true, sessionId: session.id };
  } catch (error) {
    return { isOk: false, message: formatError(error) };
  }
};
