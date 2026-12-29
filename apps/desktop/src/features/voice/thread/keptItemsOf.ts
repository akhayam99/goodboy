import type { VoiceTurnItem } from '@goodboy/types';
import { hasMailRead } from './hasMailRead';
import { MAIL_NOT_KEPT } from './MAIL_NOT_KEPT';

type Params = { readonly items: ReadonlyArray<VoiceTurnItem> };

export const keptItemsOf = ({ items }: Params): ReadonlyArray<VoiceTurnItem> => {
  if (!hasMailRead({ items })) {
    return items;
  }
  return items.map((item): VoiceTurnItem => {
    if (item.kind === 'answer') {
      return { ...item, markdown: MAIL_NOT_KEPT, refs: [] };
    }
    if (item.kind === 'choice') {
      return { ...item, question: MAIL_NOT_KEPT, options: [] };
    }
    return item;
  });
};
