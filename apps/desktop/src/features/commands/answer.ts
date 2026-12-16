import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { PageDestinationId } from '../../shared/navigation/destinations';

export type AnswerTarget =
  | { readonly kind: 'session'; readonly sessionId: SessionId }
  | { readonly kind: 'pullRequest'; readonly sessionId: SessionId }
  | { readonly kind: 'place'; readonly place: PageDestinationId | 'board' };

export type AnswerFact = {
  readonly label: string;
  readonly value: string;
};

export type AnswerItem = {
  readonly key: string;
  readonly label: string;
  readonly detail: string | null;
  readonly target: AnswerTarget;
};

export type AnswerRefresh =
  | { readonly kind: 'pullRequest'; readonly sessionId: SessionId }
  | {
      readonly kind: 'tracker';
      readonly workspaceId: WorkspaceId;
      readonly sessionId: SessionId | null;
    };

export type Answer = {
  readonly headline: string;
  readonly facts: ReadonlyArray<AnswerFact>;
  readonly target: AnswerTarget | null;
  readonly items: ReadonlyArray<AnswerItem>;
  readonly asOf: number;
  readonly refresh: AnswerRefresh | null;
};
