import { PRIVATE_READ_IDS } from './PRIVATE_READ_IDS';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = { readonly tool: string };

export const privateReadOf = ({ tool }: Params): PrivateReadId | null =>
  PRIVATE_READ_IDS.find((id) => PRIVATE_READS[id].tools.includes(tool)) ?? null;
