import { lendWaitingTextOf } from '../../../browser/lendWords';
import { permissionAskTitleOf } from '../../../permissions/permissionAskTitleOf';
import { permissionSubjectOf } from '../../../permissions/permissionSubjectOf';
import type { NeedsYouItem } from '../../components/SessionOverviewPane/needsYouItemsOf';

type Params = {
  readonly items: ReadonlyArray<NeedsYouItem>;
  readonly askerNoun: string | null;
};

type ItemParams = Pick<Params, 'askerNoun'> & {
  readonly item: NeedsYouItem;
};

export type WaitItem = Exclude<NeedsYouItem, { readonly kind: 'question' }>;

export type WaitRow = Readonly<{
  id: string;
  title: string;
  detail: string;
  item: WaitItem;
}>;

const waitRowOf = ({ item, askerNoun }: ItemParams): ReadonlyArray<WaitRow> => {
  const { id } = item;
  switch (item.kind) {
    case 'question':
      return [];
    case 'move':
      return [{ id, title: item.card.title, detail: item.card.detail ?? '', item }];
    case 'permission': {
      const { ask } = item.permission;
      return [
        {
          id,
          title: permissionAskTitleOf({
            asker: askerNoun ?? 'The agent',
            toolName: ask.toolName,
          }),
          detail: permissionSubjectOf({ toolName: ask.toolName, input: ask.input }) ?? '',
          item,
        },
      ];
    }
    case 'lead':
      return [{ id, title: item.wait.title, detail: item.wait.meta, item }];
    case 'browser':
      return [{ id, title: lendWaitingTextOf({ lend: item.lend }), detail: '', item }];
    case 'unsent':
      return [
        {
          id,
          title:
            item.delivery.pairs.length === 1
              ? "Your answer isn't sent yet"
              : "Your answers aren't sent yet",
          detail: item.delivery.error,
          item,
        },
      ];
    default: {
      const exhaustive: never = item;
      return exhaustive;
    }
  }
};

export const waitRowsOf = ({ items, askerNoun }: Params): ReadonlyArray<WaitRow> =>
  items.flatMap((item) => waitRowOf({ item, askerNoun }));
