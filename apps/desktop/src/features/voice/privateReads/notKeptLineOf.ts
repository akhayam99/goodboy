import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = { readonly reads: ReadonlyArray<PrivateReadId> };

export const notKeptLineOf = ({ reads }: Params): string => {
  const about = reads.map((id) => PRIVATE_READS[id].about).join(' and ');
  return `Answered about ${about}. What it said isn't kept.`;
};
