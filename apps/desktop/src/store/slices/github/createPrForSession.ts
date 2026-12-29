import { detectRepoSlug } from '@goodboy/core/github';
import { formatError } from '@goodboy/ui';
import { findPrSeriesMembership, upsertMountPullRequestLink } from '@goodboy/db';
import type {
  IsoDateTime,
  MountId,
  MountPullRequestLink,
  ProjectId,
  PrSeriesMembership,
  SessionExternalTask,
  SessionId,
} from '@goodboy/types';
import { tauriGhRunner } from '../../../features/integrations/github/github';
import { appendClosingReferences } from '../../../features/integrations/github/appendClosingReferences';
import { closingIssueReferences } from '../../../features/integrations/github/closingIssueReferences';
import { createPrFailureText } from '../../../features/integrations/github/createPrFailureText';
import { partOfReferences } from '../../../features/integrations/github/partOfReferences';
import { requestBaseBranchOf } from '../../../features/integrations/shared/requestBaseBranchOf';
import { seriesReferenceLines } from '../pr-series/seriesReferences';
import { tauriDatabase } from '../../../shared/lib/db';
import { CancelledError } from '../../../shared/lib/processCancel/CancelledError';
import { isScribeWriting } from '../scribe/isScribeWriting';
import { signScribeBody } from '../scribe/scribeSignature';
import { readOnlineRemoteSha } from '../../runtime/worktreeStatuses/onlyOnline';
import { mountRequestEventPayload } from '../project-mounts/mountRequests';
import { githubRequestHost } from './mountPrLink';
import { PrPushFailedError } from './PrPushFailedError';
import { ScribeWritingError } from './ScribeWritingError';
import { pushFailureReason } from '../../../features/resolve/pushFailureReason';
import { resolveSessionPrFetch } from './resolveSessionPrFetch';
import type { GetFn, SetFn } from './types';
import { ReportedError } from '../notifications/reportedError';
import { projectById } from '../projects/projectIndex';

type CreatePrReferenceMode = 'closing' | 'part-of' | 'none';

export type CreatePrInput = {
  readonly sessionId: SessionId;
  readonly mountId?: MountId;
  readonly title?: string;
  readonly body?: string;
  readonly base?: string;
  readonly draft?: boolean;
  readonly referenceMode?: CreatePrReferenceMode;
  readonly isScribeBody?: boolean;
  readonly excludedIssues?: ReadonlyArray<number>;
  readonly forcePush?: { readonly confirmedOnlyOnline: ReadonlyArray<string> | null };
  readonly pushSha?: string;
  readonly onPushed?: () => void;
  readonly cancelKey?: string;
  readonly canPushWhileAgentWorks?: true;
};

export type CreatedPr = {
  readonly number: number | null;
  readonly url: string | null;
};

const PR_URL = /\/pull\/(\d+)(?:$|[?#/])/;

type ParseParams = {
  readonly stdout: string;
};

type SeriesLineParams = {
  readonly membership: PrSeriesMembership | null;
  readonly tasks: ReadonlyArray<SessionExternalTask>;
  readonly projectId: ProjectId;
  readonly branch: string;
  readonly body: string;
};

const partOfLines = ({
  membership,
  tasks,
  projectId,
  branch,
  body,
}: SeriesLineParams): ReadonlyArray<string> => {
  const fromSeries =
    membership === null
      ? []
      : seriesReferenceLines({ series: membership.series, member: membership.member, body });
  const fromTasks = partOfReferences({ tasks, projectId, branch, body }).filter(
    (line) => !fromSeries.includes(line),
  );
  return [...fromTasks, ...fromSeries];
};

const parseCreatedPrUrl = ({ stdout }: ParseParams): string | null => {
  const lines = stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('http'));
  for (const line of lines.reverse()) {
    if (PR_URL.test(line)) {
      return line;
    }
  }
  return null;
};

type StderrParams = {
  readonly stderr: string;
};

const ALREADY_EXISTS = /already exists/i;

const existingPrUrlOf = ({ stderr }: StderrParams): string | null =>
  ALREADY_EXISTS.test(stderr) ? parseCreatedPrUrl({ stdout: stderr }) : null;

export const createPrForSession = (_set: SetFn, get: GetFn) => {
  return async ({
    sessionId,
    mountId,
    title,
    body,
    base,
    draft,
    referenceMode,
    isScribeBody,
    excludedIssues,
    forcePush,
    pushSha,
    onPushed,
    cancelKey,
    canPushWhileAgentWorks,
  }: CreatePrInput): Promise<CreatedPr> => {
    const target = resolveSessionPrFetch({
      state: get(),
      sessionId,
      ...(mountId === undefined ? {} : { mountId }),
    });
    if (target === null) {
      throw new Error(
        'No mount is linked to this session yet, open it once so its worktree resolves.',
      );
    }
    const { session, mount, cwd } = target;
    const isBlockedByScribe = (): boolean =>
      isScribeBody !== true && isScribeWriting({ scribeWork: get().scribeWork, mountId: mount.id });
    if (isBlockedByScribe()) {
      throw new ScribeWritingError();
    }
    const workspace = get().workspaces.find((candidate) => candidate.id === session.workspaceId);
    if (workspace === undefined) {
      throw new Error('Workspace not found for this session.');
    }
    if (mount.branch.length === 0) {
      throw new Error(
        'No branch is linked to this mount yet, open it once so its worktree resolves.',
      );
    }
    const ghOptions = {
      cwd,
      workspaceId: session.workspaceId,
      projectId: mount.projectId,
    };
    const repository =
      mount.repoSlug ??
      (await detectRepoSlug(tauriGhRunner, cwd, session.workspaceId, mount.projectId));
    if (repository === null || repository === '') {
      throw new Error('No GitHub repository is linked to this mount.');
    }
    const linkedTasks = get().sessionExternalTasks[sessionId] ?? [];
    const membership = await findPrSeriesMembership({
      db: tauriDatabase,
      sessionId,
      mountId: mount.id,
      branch: mount.branch,
    });
    const mode = referenceMode ?? (membership === null ? 'closing' : 'part-of');
    const partOfTasks = linkedTasks.filter((task) => task.relation === 'part-of');
    const isKept = (task: SessionExternalTask): boolean =>
      !(excludedIssues ?? []).includes(Number.parseInt(task.externalId.trim(), 10));
    const references = mode === 'closing' ? linkedTasks.filter(isKept) : [];
    const projectBaseBranch = projectById(get().projects, mount.projectId)?.baseBranch;
    const baseBranch = await requestBaseBranchOf({
      candidates: [base, mount.baseBranch, projectBaseBranch],
      cwd,
    });
    const args = ['pr', 'create', '--repo', repository, '--head', mount.branch];
    const hasFields = title !== undefined || body !== undefined;
    if (hasFields) {
      const filledBody = body ?? '';
      args.push('--title', title?.trim() || session.goal);
      const finalBody = appendClosingReferences({
        body: filledBody,
        references: closingIssueReferences({
          tasks: references,
          projectId: mount.projectId,
          branch: mount.branch,
          body: filledBody,
        }),
        lines:
          mode === 'part-of'
            ? partOfLines({
                membership,
                tasks: linkedTasks,
                projectId: mount.projectId,
                branch: mount.branch,
                body: filledBody,
              })
            : mode === 'closing'
              ? partOfReferences({
                  tasks: partOfTasks,
                  projectId: mount.projectId,
                  branch: mount.branch,
                  body: filledBody,
                })
              : [],
      });
      args.push('--body', isScribeBody === true ? signScribeBody({ body: finalBody }) : finalBody);
    } else {
      args.push('--fill');
    }
    if (baseBranch !== undefined) {
      args.push('--base', baseBranch);
    }
    const isDraft = draft ?? true;
    if (isDraft) {
      args.push('--draft');
    }

    const stopKey = forcePush === undefined ? cancelKey : undefined;
    const owner = {
      sessionId,
      mountId: mount.id,
      ...(canPushWhileAgentWorks === true && { canPushWhileAgentWorks }),
    };
    const pushed = await get().pushBranch(
      forcePush === undefined
        ? {
            ...owner,
            mode: 'plain',
            ...(pushSha === undefined ? {} : { sha: pushSha, expectedBranch: mount.branch }),
            ...(stopKey === undefined ? {} : { cancelKey: stopKey }),
          }
        : {
            ...owner,
            mode: 'lease',
            guard: {
              kind: 'confirmed',
              confirmedOnlyOnline: forcePush.confirmedOnlyOnline,
              confirmedRemoteSha: readOnlineRemoteSha({ mountId: mount.id }),
            },
          },
    );
    if (!pushed.ok && pushed.reason === 'cancelled') {
      throw new CancelledError();
    }
    if (!pushed.ok && pushed.reason === 'busy') {
      throw new Error(pushed.error);
    }
    if (!pushed.ok) {
      void get().emitNotification({
        kind: 'error',
        severity: 'error',
        title: "Couldn't push the branch",
        body: pushFailureReason({ error: pushed.error }),
        sessionId,
        workspaceId: workspace.id,
      });
      throw new PrPushFailedError({
        branch: mount.branch,
        mountId: mount.id,
        output: pushed.error,
      });
    }
    onPushed?.();

    if (isBlockedByScribe()) {
      throw new ScribeWritingError();
    }
    const res = await tauriGhRunner.run(
      args,
      stopKey === undefined ? ghOptions : { ...ghOptions, cancelKey: stopKey },
    );
    const existingUrl = res.exitCode === 0 ? null : existingPrUrlOf({ stderr: res.stderr });
    const isAdopted = existingUrl !== null;
    if (res.exitCode !== 0 && !isAdopted) {
      const errMsg =
        createPrFailureText({ stderr: res.stderr, base: baseBranch }) ||
        `gh pr create exited with ${res.exitCode}`;
      void get().emitNotification({
        kind: 'error',
        severity: 'error',
        title: "Couldn't create the pull request",
        body: errMsg,
        sessionId,
        workspaceId: workspace.id,
      });
      throw new ReportedError(errMsg);
    }
    const url = existingUrl ?? parseCreatedPrUrl({ stdout: res.stdout });
    const number = url === null ? null : Number(PR_URL.exec(url)?.[1] ?? Number.NaN);
    let unrecorded: { readonly error: unknown } | null = null;
    if (url !== null && number !== null && Number.isInteger(number)) {
      const now = new Date().toISOString() as IsoDateTime;
      const link: MountPullRequestLink = {
        id: crypto.randomUUID(),
        mountId: mount.id,
        provider: 'github',
        host: githubRequestHost({ url }),
        repoSlug: repository,
        prNumber: number,
        headBranch: mount.branch,
        baseBranch: baseBranch ?? null,
        url,
        state: isDraft && !isAdopted ? 'draft' : 'open',
        snapshot: null,
        lastObservedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await upsertMountPullRequestLink({ db: tauriDatabase, sessionId, link });
        await get().recordSessionEventOnce({
          sessionId,
          kind: 'pr_created',
          payload: mountRequestEventPayload({
            mountId: mount.id,
            projectId: mount.projectId,
            identity: link,
            title: title?.trim() || session.goal,
            url,
            branch: mount.branch,
          }),
        });
      } catch (error) {
        unrecorded = { error };
      }
    }
    try {
      await get().refreshSessionPr(sessionId, { force: true, mountId: mount.id });
    } catch (error) {
      unrecorded ??= { error };
    }
    if (unrecorded !== null && number !== null && Number.isInteger(number)) {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: `Opened #${number}, but the link wasn't saved`,
        body: `Refresh to pick it up. ${formatError(unrecorded.error)}`,
        sessionId,
        workspaceId: workspace.id,
      });
    }
    const created = get().mountGithub?.[mount.id]?.pr ?? null;
    if (!hasFields && created !== null && mode === 'closing') {
      const filledReferences = closingIssueReferences({
        tasks: linkedTasks,
        projectId: mount.projectId,
        branch: mount.branch,
        body: created.body,
      });
      if (filledReferences.length > 0) {
        await get()
          .editPr(sessionId, created.number, {
            body: appendClosingReferences({ body: created.body, references: filledReferences }),
            mountId: mount.id,
          })
          .catch((error: unknown) => {
            void get().emitNotification({
              kind: 'error',
              severity: 'warning',
              title: 'Pull request opened without its issue links',
              body: `${filledReferences
                .map((reference) => reference.line)
                .join(', ')} couldn't be added to the description: ${formatError(error)}`,
              sessionId,
              workspaceId: workspace.id,
            });
          });
      }
    }
    void get().emitNotification({
      kind: 'pr-created',
      severity: 'success',
      title: isAdopted
        ? `Linked the existing pull request for ${session.goal}`
        : `Pull request created for ${session.goal}`,
      sessionId,
      workspaceId: workspace.id,
      action: { kind: 'open-place', sessionId, reason: 'pr-opened', mountId: mount.id },
    });
    const isNumbered = number !== null && Number.isInteger(number);
    return {
      number: isNumbered ? number : (created?.number ?? null),
      url: url ?? created?.url ?? null,
    };
  };
};
