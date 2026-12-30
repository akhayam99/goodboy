import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = { readonly reads: ReadonlyArray<PrivateReadId> };

export const stepNotKeptLineOf = ({ reads }: Params): string =>
  `A change after ${reads.map((id) => PRIVATE_READS[id].one).join(' and ')}, not made`;
