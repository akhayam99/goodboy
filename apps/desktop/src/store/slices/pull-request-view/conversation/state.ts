import type { PullRequestComment } from '@goodboy/core/review-source';
import type { MountId } from '@goodboy/types';

export type ConversationReply = {
  readonly to: string;
  readonly login: string;
};

export type ConversationDraft = {
  readonly text: string;
  readonly reply: ConversationReply | null;
};

type ConversationSend =
  | { readonly kind: 'idle' }
  | { readonly kind: 'sending' }
  | { readonly kind: 'failed'; readonly message: string };

type ConversationAttempt = {
  readonly body: string;
  readonly knownIds: ReadonlyArray<string>;
};

export type RequestConversation = {
  readonly comments: ReadonlyArray<PullRequestComment> | null;
  readonly sent: ReadonlyArray<PullRequestComment>;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly draft: ConversationDraft;
  readonly send: ConversationSend;
  readonly attempt: ConversationAttempt | null;
};

export type RequestConversationState = {
  readonly requestConversations: Readonly<
    Record<MountId, Readonly<Record<string, RequestConversation>>>
  >;
};

export const EMPTY_CONVERSATION: RequestConversation = {
  comments: null,
  sent: [],
  isLoading: false,
  error: null,
  draft: { text: '', reply: null },
  send: { kind: 'idle' },
  attempt: null,
};

export const requestConversationInitialState: RequestConversationState = {
  requestConversations: {},
};
