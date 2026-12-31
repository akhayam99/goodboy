import type { AutoDelegation } from '@goodboy/db';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';
import { folderPathOf } from '../../../../features/auto/folderPathOf';
import type { AdmitChildInput } from '../admit';
import { isPlaceMount } from '../mount/isPlaceMount';

type Params = {
  readonly children: ReadonlyArray<AdmitChildInput>;
  readonly slots: ReadonlyArray<number>;
  readonly open: ReadonlyArray<AutoDelegation>;
};

type Folder = {
  readonly label: string;
  readonly isPlace: boolean;
  readonly writers: ReadonlyArray<string>;
};

export const sharedFolderNotesOf = ({ children, slots, open }: Params): ReadonlyArray<string> => {
  const folders = new Map<string, Folder>();
  for (const [index, child] of children.entries()) {
    const path = folderPathOf({ delegation: child });
    if (path === null) {
      continue;
    }
    const known = folders.get(path);
    const name = textFieldOf({ source: child.target, key: 'mountName' }) ?? 'one folder';
    const branch = textFieldOf({ source: child.target, key: 'branch' }) ?? 'one branch';
    const mountId = textFieldOf({ source: child.target, key: 'mountId' });
    const isPlace = mountId !== null && isPlaceMount({ mount: { id: mountId } });
    folders.set(path, {
      isPlace,
      label: isPlace ? name : `${name} on branch ${branch}`,
      writers: [...(known?.writers ?? []), `child ${(slots[index] ?? index) + 1}`],
    });
  }
  return [...folders].flatMap(([path, folder]): ReadonlyArray<string> => {
    const earlier = open
      .filter((delegation) => folderPathOf({ delegation }) === path)
      .map((delegation) => delegation.id);
    const writers = [...earlier, ...folder.writers];
    if (writers.length > 1 && folder.isPlace) {
      return [
        `${writers.join(', ')}: They write in the same folder, ${folder.label}, so they work one after another.`,
      ];
    }
    return writers.length < 2
      ? []
      : [
          `${writers.join(', ')} write in the same folder, ${folder.label}, so they work one after another and not in parallel. For work side by side or on separate branches give each its own "branch"`,
        ];
  });
};
