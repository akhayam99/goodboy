import type { CalendarRange, SessionId, WorkspaceId } from '@goodboy/types';
import type { PageDestinationId } from '../../shared/navigation/destinations';
import type { TouchedId } from './stepOutcome';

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

export type AnswerRefresh = {
  readonly workspaceId: WorkspaceId | null;
  readonly sessionIds: ReadonlyArray<SessionId>;
  readonly calendar?: CalendarRange;
  readonly isOfferedNow?: boolean;
};

export type Answer = {
  readonly headline: string;
  readonly facts: ReadonlyArray<AnswerFact>;
  readonly target: AnswerTarget | null;
  readonly items: ReadonlyArray<AnswerItem>;
  readonly asOf: number;
  readonly refresh: AnswerRefresh | null;
  readonly about?: ReadonlyArray<TouchedId>;
};
