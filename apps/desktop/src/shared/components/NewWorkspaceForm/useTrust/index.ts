import { useEffect, useMemo, useState } from 'react';
import type { Project } from '@goodboy/types';
import { readStartingPlace } from '../../../../store/slices/folder-purpose/readStartingPlace';
import { draftFolders } from '../draftFolders';
import type { FolderEntry } from '../folderEntry';
import { trustOf, type Trust } from '../trustOf';

type Params = {
  readonly folders: ReadonlyArray<FolderEntry>;
};

type KindByPick = ReadonlyMap<string, Project['kind']>;

type FolderParams = {
  readonly folder: FolderEntry;
};

type KindParams = FolderParams & {
  readonly kindByPick: KindByPick;
};

const NOTHING_READ: KindByPick = new Map();

const pickKeyOf = ({ folder }: FolderParams): string => `${folder.pick}:${folder.path}`;

const isNewRepository = ({ folder }: FolderParams): boolean =>
  folder.kind === 'repository' && folder.scope === 'repository' && folder.conflict === null;

const startingKindOf = ({ folder, kindByPick }: KindParams): Project['kind'] | null => {
  if (isNewRepository({ folder })) {
    return kindByPick.get(pickKeyOf({ folder })) ?? null;
  }
  return folder.kind === 'unreadable' || folder.conflict === null
    ? 'folder'
    : folder.conflict.projectKind;
};

export const useTrust = ({ folders }: Params): Trust | null => {
  const [kindByPick, setKindByPick] = useState<KindByPick>(NOTHING_READ);
  const unread = useMemo(
    () =>
      folders.filter(
        (folder) => isNewRepository({ folder }) && !kindByPick.has(pickKeyOf({ folder })),
      ),
    [folders, kindByPick],
  );

  useEffect(() => {
    if (unread.length === 0) {
      return;
    }
    let isCurrent = true;
    const read = async () => {
      const places = await Promise.allSettled(
        unread.map(({ path }) => readStartingPlace({ path })),
      );
      const answered = unread.flatMap((folder, index) => {
        const place = places[index];
        return place?.status === 'fulfilled'
          ? [[pickKeyOf({ folder }), place.value.kind] as const]
          : [];
      });
      if (isCurrent && answered.length > 0) {
        setKindByPick((current) => new Map([...current, ...answered]));
      }
    };
    void read();
    return () => {
      isCurrent = false;
    };
  }, [unread]);

  const kinds = draftFolders({ folders })
    .filter((folder) => folder.kind !== 'unreadable')
    .map((folder) => startingKindOf({ folder, kindByPick }));
  const known = kinds.filter((kind) => kind !== null);
  return known.length === kinds.length ? trustOf({ kinds: known }) : null;
};
