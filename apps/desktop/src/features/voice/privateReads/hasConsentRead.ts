import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = { readonly reads: ReadonlyArray<PrivateReadId> };

export const hasConsentRead = ({ reads }: Params): boolean =>
  reads.some((id) => PRIVATE_READS[id].consent !== null);
