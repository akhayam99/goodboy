import {
  hostActionLabelOf,
  hostActionMarkerOf,
  type HostAction,
  type HostActionOutcome,
} from '@goodboy/core/auto';
import type { ReviewSourceThread } from '@goodboy/core/review-source';
import type { PullRequestRefs } from '@goodboy/core/github';
import { formatError } from '@goodboy/ui';

type BodyParams = {
  readonly body: string;
};

type ThreadParams = {
  readonly threadId: string;
};

type ReplyParams = ThreadParams & BodyParams;

type BaseParams = {
  readonly base: string;
};

type BranchParams = {
  readonly name: string;
};

export type HostPublisher = Readonly<{
  listComments: () => Promise<ReadonlyArray<string>>;
  createComment: (params: BodyParams) => Promise<void>;
  listThreads: () => Promise<ReadonlyArray<ReviewSourceThread>>;
  reply: (params: ReplyParams) => Promise<void>;
  resolve: (params: ThreadParams) => Promise<void>;
  readBase: () => Promise<string>;
  retarget: (params: BaseParams) => Promise<void>;
  readDefaultBranch: () => Promise<string>;
  listOpenPullRequests: () => Promise<ReadonlyArray<PullRequestRefs>>;
  deleteBranch: (params: BranchParams) => Promise<void>;
}>;

type Params = Readonly<{
  publisher: HostPublisher;
  action: Exclude<HostAction, Readonly<{ kind: 'close' | 'renameBranch' | 'dropArea' }>>;
  key: string;
  isConfirmed?: boolean;
}>;

type DeleteParams = Readonly<{
  publisher: HostPublisher;
  name: string;
  isConfirmed: boolean;
  label: string;
}>;

const deleteOutcomeOf = async ({
  publisher,
  name,
  isConfirmed,
  label,
}: DeleteParams): Promise<HostActionOutcome> => {
  if ((await publisher.readDefaultBranch()) === name) {
    return { kind: 'failed', line: `Could not ${label}: ${name} is the default branch` };
  }
  const users = (await publisher.listOpenPullRequests()).filter(
    (pullRequest) => pullRequest.head === name || pullRequest.base === name,
  );
  const first = users[0];
  if (first !== undefined) {
    const role = first.head === name ? 'its head' : 'its base';
    return {
      kind: 'failed',
      line: `Could not ${label}: pull request #${first.number} still uses it as ${role}. Retarget it first`,
    };
  }
  if (!isConfirmed) {
    return {
      kind: 'asked',
      line: `Asked the user to allow: ${label}. It cannot be undone`,
    };
  }
  await publisher.deleteBranch({ name });
  return { kind: 'done', line: `Did ${label}` };
};

export const publishHostAction = async ({
  publisher,
  action,
  key,
  isConfirmed = false,
}: Params): Promise<HostActionOutcome> => {
  const label = hostActionLabelOf({ action });
  const marker = hostActionMarkerOf({ key });
  const done: HostActionOutcome = { kind: 'done', line: `Did ${label}` };
  const already: HostActionOutcome = { kind: 'already', line: `Already did: ${label}` };
  try {
    if (action.kind === 'retarget') {
      const previous = await publisher.readBase();
      if (previous === action.base) {
        return already;
      }
      await publisher.retarget({ base: action.base });
      return { ...done, previousBase: previous };
    }
    if (action.kind === 'deleteBranch') {
      return await deleteOutcomeOf({ publisher, name: action.name, isConfirmed, label });
    }
    if (action.kind === 'comment') {
      const bodies = await publisher.listComments();
      if (bodies.some((body) => body.includes(marker))) {
        return already;
      }
      await publisher.createComment({ body: `${action.body}\n\n${marker}` });
      return done;
    }
    const thread = (await publisher.listThreads()).find(
      (candidate) => candidate.providerThreadId === action.threadId,
    );
    if (thread === undefined) {
      return {
        kind: 'failed',
        line: `Could not ${label}: that thread is not on this pull request`,
      };
    }
    if (action.kind === 'resolve') {
      if (thread.isResolved) {
        return already;
      }
      await publisher.resolve({ threadId: action.threadId });
      return done;
    }
    if (thread.comments.some((comment) => comment.body.includes(marker))) {
      return already;
    }
    await publisher.reply({ threadId: action.threadId, body: `${action.body}\n\n${marker}` });
    return done;
  } catch (error) {
    return {
      kind: 'failed',
      line: `Could not ${label}: ${formatError(error)}`,
    };
  }
};
