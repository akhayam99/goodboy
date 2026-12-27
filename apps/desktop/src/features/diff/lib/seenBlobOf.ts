import { patchSectionsOf } from './patchSectionsOf';

type Params = {
  readonly patch: string;
  readonly path: string;
};

const NEW_SIDE = /^index [0-9a-f]+\.\.([0-9a-f]+)/m;
const NO_CONTENT = /^0+$/;

export const seenBlobOf = ({ patch, path }: Params): string | null => {
  const found = patchSectionsOf({ patch }).get(path)?.match(NEW_SIDE)?.[1];
  return found === undefined || NO_CONTENT.test(found) ? null : found;
};
