import {
  hostActionLabelOf,
  hostActionMarkerOf,
  type HostAction,
  type HostActionOutcome,
} from '@goodboy/core/auto';
import type { ReviewSourceThread } from '@goodboy/core/review-source';
import { formatError } from '@goodboy/ui';

type BodyParams = {
  readonly body: string;
};

type ThreadParams = {
  readonly threadId: string;
};

type ReplyParams = ThreadParams & BodyParams;

export type HostPublisher = Readonly<{
  listComments: () => Promise<ReadonlyArray<string>>;
  createComment: (params: BodyParams) => Promise<void>;
  listThreads: () => Promise<ReadonlyArray<ReviewSourceThread>>;
  reply: (params: ReplyParams) => Promise<void>;
  resolve: (params: ThreadParams) => Promise<void>;
}>;

type Params = Readonly<{
  publisher: HostPublisher;
  action: HostAction;
  key: string;
}>;

export const publishHostAction = async ({
  publisher,
  action,
  key,
}: Params): Promise<HostActionOutcome> => {
  const label = hostActionLabelOf({ action });
  const marker = hostActionMarkerOf({ key });
  const done: HostActionOutcome = { kind: 'done', line: `Did ${label}` };
  const already: HostActionOutcome = { kind: 'already', line: `Already did: ${label}` };
  try {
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
