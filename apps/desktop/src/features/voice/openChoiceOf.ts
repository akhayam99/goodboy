import type { VoiceTurnItem } from '@goodboy/types';

type ChoiceItem = Extract<VoiceTurnItem, { readonly kind: 'choice' }>;

type Params = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export type OpenChoice = {
  readonly at: number;
  readonly choice: ChoiceItem;
};

export const openChoiceOf = ({ items }: Params): OpenChoice | null => {
  for (let at = items.length - 1; at >= 0; at -= 1) {
    const item = items[at];
    if (item?.kind === 'choice' && item.picked === null) {
      return { at, choice: item };
    }
  }
  return null;
};
