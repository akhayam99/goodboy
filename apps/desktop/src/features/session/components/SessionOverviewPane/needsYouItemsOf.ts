import type { OpenQuestion } from '@goodboy/types';
import type { BrowserLend } from '../../../../store/slices/browser-lend/types';
import type { PendingOpenQuestionDelivery } from '../../../../store/slices/open-questions/state';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import type { LeadWait } from './leadWaitsOf';
import type { SessionPermissionAsk } from './useSessionPermissionAsk';

export type NeedsYouItem =
  | { readonly kind: 'move'; readonly id: string; readonly card: ActionCardModel }
  | { readonly kind: 'question'; readonly id: string; readonly question: OpenQuestion }
  | {
      readonly kind: 'permission';
      readonly id: string;
      readonly permission: SessionPermissionAsk;
    }
  | { readonly kind: 'lead'; readonly id: string; readonly wait: LeadWait }
  | { readonly kind: 'browser'; readonly id: string; readonly lend: BrowserLend }
  | {
      readonly kind: 'unsent';
      readonly id: string;
      readonly delivery: PendingOpenQuestionDelivery;
    };

type Params = {
  readonly moves: ReadonlyArray<ActionCardModel>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly permission: SessionPermissionAsk | null;
  readonly leadWaits: ReadonlyArray<LeadWait>;
  readonly browserAsk: BrowserLend | null;
  readonly unsent?: PendingOpenQuestionDelivery | null;
};

type TwinParams = {
  readonly card: ActionCardModel;
  readonly permission: SessionPermissionAsk;
};

const isSamePermission = ({ card, permission }: TwinParams): boolean =>
  card.source.kind === 'suggestion' &&
  card.source.suggestion.kind === 'approve-tool' &&
  card.source.suggestion.payload.agentId === permission.agentId;

export const needsYouItemsOf = ({
  moves,
  questions,
  permission,
  leadWaits,
  browserAsk,
  unsent = null,
}: Params): ReadonlyArray<NeedsYouItem> => [
  ...moves
    .filter((card) => permission === null || !isSamePermission({ card, permission }))
    .map((card): NeedsYouItem => ({ kind: 'move', id: card.id, card })),
  ...questions.map((question): NeedsYouItem => ({
    kind: 'question',
    id: `question:${question.id}`,
    question,
  })),
  ...(unsent === null
    ? []
    : [
        {
          kind: 'unsent' as const,
          id: `unsent:${unsent.pairs.map((pair) => pair.id).join(',')}`,
          delivery: unsent,
        },
      ]),
  ...(permission === null
    ? []
    : [
        {
          kind: 'permission' as const,
          id: `permission:${permission.agentId}:${permission.ask.runId}:${permission.ask.toolUseId}`,
          permission,
        },
      ]),
  ...leadWaits.map((wait): NeedsYouItem => ({ kind: 'lead', id: `lead:${wait.id}`, wait })),
  ...(browserAsk === null
    ? []
    : [
        {
          kind: 'browser' as const,
          id: `browser-ask:${browserAsk.ask?.id ?? browserAsk.tabId}`,
          lend: browserAsk,
        },
      ]),
];
