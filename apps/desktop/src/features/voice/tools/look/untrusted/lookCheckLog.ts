import { checkGroupOf, checksRunsOf } from '../../../../integrations/github/checksRollup';
import type { PullRequestRef } from '../../../../commands/resolvedArgs';
import { branchGithubOf } from '../../../../../store/slices/github/branchGithubOf';
import { selectDisplayedMount } from '../../../../../store/slices/project-mounts/selectors';
import { sessionPullRequestOf } from '../../../../../store/slices/review-source/sessionPullRequestOf';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../../../store/store';
import { pullRequestOwnerOf } from '../pullRequestOwnerOf';
import { notAvailableOf } from './notAvailableOf';
import { tailReadOf } from './tailReadOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: AppStore;
  readonly pullRequest: PullRequestRef;
  readonly check?: string;
};

const SOURCE = 'check log';

export const lookCheckLog = ({ state, pullRequest, check }: Params): UntrustedRead => {
  const sessionId = pullRequestOwnerOf({ state, pullRequest });
  const pr = sessionId === null ? null : sessionPullRequestOf({ state, sessionId });
  if (sessionId === null || pr === null || pr.number !== pullRequest.number) {
    return notAvailableOf({ source: SOURCE, reason: "That pull request isn't loaded." });
  }
  const runs = checksRunsOf({ pr, detail: branchGithubOf({ state, sessionId })?.detail ?? null });
  if (runs === null) {
    return notAvailableOf({
      source: SOURCE,
      reason: "The checks of that pull request aren't loaded.",
    });
  }
  const failing = runs.filter((run) => checkGroupOf({ conclusion: run.conclusion }) === 'failing');
  const wanted = check?.trim().toLowerCase() ?? '';
  const run =
    wanted === ''
      ? failing[0]
      : failing.find((candidate) => candidate.name.toLowerCase().includes(wanted));
  if (run === undefined) {
    return notAvailableOf({ source: SOURCE, reason: 'No failing check matches.' });
  }
  if (run.detailsUrl === null) {
    return notAvailableOf({ source: SOURCE, reason: 'That check has no log.' });
  }
  const reading = state.checkLogs[run.detailsUrl];
  if (reading === undefined) {
    const mount = selectDisplayedMount({ state, sessionId });
    const workspaceId = sessionById(state.sessions, sessionId)?.workspaceId ?? null;
    if (mount === null || workspaceId === null) {
      return notAvailableOf({
        source: SOURCE,
        reason: 'That session has no folder to read the log from.',
      });
    }
    void state.readCheckLog({
      check: run,
      cwd: mount.worktreePath,
      workspaceId,
      projectId: mount.projectId,
    });
    return notAvailableOf({
      source: SOURCE,
      reason: 'Loading the log now. Look again in a moment.',
    });
  }
  if (reading.status === 'none' || reading.lines.length === 0) {
    return notAvailableOf({ source: SOURCE, reason: 'No log for that check.' });
  }
  const tail = tailReadOf({ text: reading.lines.join('\n'), lineCount: UNTRUSTED_CAPS.logLines });
  return {
    text: tail.text,
    source: SOURCE,
    isTruncated: tail.isTruncated,
    concluded: `Log of one failing check: ${tail.lineCount} lines`,
  };
};
