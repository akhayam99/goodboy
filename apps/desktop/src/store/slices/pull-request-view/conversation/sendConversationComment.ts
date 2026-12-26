import { isPullRequestPortError, type PullRequestComment } from '@goodboy/core/review-source';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { appendAttribution } from '../../../../shared/utils/attribution';
import { isSessionAttributionEnabled } from '../../mount-request/sessionAttribution';
import { conversationOf } from './conversationOf';
import { conversationPortOf } from './conversationPortOf';
import { patchConversation } from './patchConversation';
import { EMPTY_CONVERSATION, type RequestConversation } from './state';
import type { ConversationTargetParams, GetFn, SetFn } from './types';
import { viewerLoginOf } from './viewerLoginOf';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type RunParams = Params & ConversationTargetParams;

const NOT_CHECKED = "It isn't known if the last try arrived, so nothing was sent again";
const NOT_READ = "The conversation can't be read, so nothing was sent";
const ARRIVED = 'The last try did arrive. Press Comment again to add this text as one more';

type SameParams = {
  readonly left: string;
  readonly right: string;
};

const isSameText = ({ left, right }: SameParams): boolean =>
  left.replaceAll('\r\n', '\n').trim() === right.replaceAll('\r\n', '\n').trim();

type ErrorParams = {
  readonly error: unknown;
};

const isSurelyNotSent = ({ error }: ErrorParams): boolean =>
  isPullRequestPortError(error) && (error.kind === 'denied' || error.kind === 'rate_limited');

type BodyParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly text: string;
};

const commentBodyOf = ({ get, sessionId, text }: BodyParams): string =>
  appendAttribution({
    body: text.trim(),
    isEnabled: isSessionAttributionEnabled({ get, sessionId }),
    syntax: 'markdown',
  });

type ArrivedParams = {
  readonly comments: ReadonlyArray<PullRequestComment>;
  readonly attempt: NonNullable<RequestConversation['attempt']>;
  readonly viewer: string | null;
};

const arrivedOf = ({ comments, attempt, viewer }: ArrivedParams): PullRequestComment | null => {
  const known = new Set(attempt.knownIds);
  return (
    comments.find(
      (comment) =>
        !known.has(comment.id) &&
        isSameText({ left: comment.body, right: attempt.body }) &&
        (viewer === null || comment.author.login.toLowerCase() === viewer.toLowerCase()),
    ) ?? null
  );
};

type FailParams = {
  readonly message: string;
};

const sendOnce = async ({ set, get, ...target }: RunParams): Promise<void> => {
  const current = (): RequestConversation => conversationOf({ state: get(), ...target });
  const fail = ({ message }: FailParams): void =>
    patchConversation({ set, ...target, patch: () => ({ send: { kind: 'failed', message } }) });
  const { draft, attempt } = current();
  const viewer = viewerLoginOf({ state: get(), ...target });
  const body = commentBodyOf({ get, sessionId: target.sessionId, text: draft.text });
  const port = conversationPortOf({ get, ...target });
  if (attempt !== null || current().comments === null) {
    let comments: ReadonlyArray<PullRequestComment>;
    try {
      comments = await port.listComments();
    } catch (error) {
      fail({
        message: `${attempt === null ? NOT_READ : NOT_CHECKED}. ${formatError(error)}`,
      });
      return;
    }
    patchConversation({ set, ...target, patch: () => ({ comments }) });
    const arrived = attempt === null ? null : arrivedOf({ comments, attempt, viewer });
    if (arrived !== null) {
      const isAllOfIt = isSameText({ left: arrived.body, right: body });
      patchConversation({
        set,
        ...target,
        patch: () => ({
          attempt: null,
          send: isAllOfIt ? { kind: 'idle' } : { kind: 'failed', message: ARRIVED },
          ...(isAllOfIt ? { draft: EMPTY_CONVERSATION.draft } : {}),
        }),
      });
      return;
    }
  }
  const before = current();
  const knownIds = [...(before.comments ?? []), ...before.sent].map((comment) => comment.id);
  patchConversation({ set, ...target, patch: () => ({ attempt: { body, knownIds } }) });
  try {
    const { id } = await port.comment({ body, replyTo: draft.reply?.to ?? null });
    const comment: PullRequestComment = {
      id,
      replyTo: draft.reply?.to ?? id,
      author: { login: viewer ?? 'You', name: null, avatarUrl: null },
      body,
      createdAt: new Date().toISOString(),
      url: null,
    };
    patchConversation({
      set,
      ...target,
      patch: ({ sent }) => ({
        sent: [...sent, comment],
        draft: EMPTY_CONVERSATION.draft,
        send: { kind: 'idle' },
        attempt: null,
      }),
    });
  } catch (error) {
    patchConversation({
      set,
      ...target,
      patch: ({ attempt: made }) => ({
        send: { kind: 'failed', message: formatError(error) },
        attempt: isSurelyNotSent({ error }) ? null : made,
      }),
    });
    return;
  }
  await get().loadConversation(target);
};

export const sendConversationComment =
  ({ set, get }: Params) =>
  async ({ sessionId, mountId, prNumber }: ConversationTargetParams): Promise<void> => {
    const target = { sessionId, mountId, prNumber };
    const entry = conversationOf({ state: get(), ...target });
    if (entry.send.kind === 'sending' || entry.draft.text.trim() === '') {
      return;
    }
    patchConversation({ set, ...target, patch: () => ({ send: { kind: 'sending' } }) });
    try {
      await sendOnce({ set, get, ...target });
    } catch (error) {
      patchConversation({
        set,
        ...target,
        patch: () => ({ send: { kind: 'failed', message: formatError(error) } }),
      });
    }
  };
