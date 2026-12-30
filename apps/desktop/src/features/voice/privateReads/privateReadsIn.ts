import type { VoiceTurnItem } from '@goodboy/types';
import { PRIVATE_READ_IDS } from './PRIVATE_READ_IDS';
import { privateReadOf } from './privateReadOf';
import type { PrivateReadId } from './privateReadTypes';

type Params = { readonly items: ReadonlyArray<VoiceTurnItem> };

export const privateReadsIn = ({ items }: Params): ReadonlyArray<PrivateReadId> => {
  const found = new Set(
    items.map((item) => (item.kind === 'read' ? privateReadOf({ tool: item.tool }) : null)),
  );
  return PRIVATE_READ_IDS.filter((id) => found.has(id));
};
