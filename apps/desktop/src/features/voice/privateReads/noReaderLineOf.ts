import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = { readonly reads: ReadonlyArray<PrivateReadId> };

export const noReaderLineOf = ({ reads }: Params): string => {
  const asked = reads.find((id) => PRIVATE_READS[id].consent !== null);
  if (asked !== undefined) {
    return `No provider you allow can read ${PRIVATE_READS[asked].about} now. Accounts shows which ones can.`;
  }
  return PRIVATE_READS[reads[0] ?? 'mail'].noReader;
};
