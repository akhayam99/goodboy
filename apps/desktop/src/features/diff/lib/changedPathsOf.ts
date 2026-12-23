import { patchSectionsOf } from './patchSectionsOf';

type Params = {
  readonly previous: string;
  readonly next: string;
};

export const changedPathsOf = ({ previous, next }: Params): ReadonlySet<string> => {
  const before = patchSectionsOf({ patch: previous });
  const after = patchSectionsOf({ patch: next });
  const changed = new Set<string>();
  after.forEach((section, path) => {
    if (before.get(path) !== section) {
      changed.add(path);
    }
  });
  before.forEach((_section, path) => {
    if (!after.has(path)) {
      changed.add(path);
    }
  });
  return changed;
};
