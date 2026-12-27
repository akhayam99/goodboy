import { useEffect, useState } from 'react';
import { gitAuthorName } from '../../../../shared/lib/folderGit';
import { useAppStore } from '../../../../store';
import { workspaceReposOf } from '../../../../store/slices/repo-divergence/workspaceReposOf';
import { SETTING_PROFILE_NAME } from '../../settings';

type ProfileName = {
  readonly name: string;
  readonly isFromGit: boolean;
};

type Found = {
  readonly path: string;
  readonly name: string;
};

type NameParams = Pick<Found, 'name'>;

export const useProfileName = (): ProfileName => {
  const saved = useAppStore((state) => state.settings[SETTING_PROFILE_NAME] ?? '').trim();
  const path = useAppStore((state) => {
    if (state.currentWorkspaceId === null) {
      return null;
    }
    const [repo] = workspaceReposOf({
      projects: state.projects,
      workspaceId: state.currentWorkspaceId,
    });
    return repo?.rootPath ?? null;
  });
  const [found, setFound] = useState<Found | null>(null);
  const hasName = saved !== '';

  useEffect(() => {
    if (hasName || path === null) {
      return undefined;
    }
    let isCurrent = true;
    const show = ({ name }: NameParams): void => {
      if (isCurrent) {
        setFound({ path, name });
      }
    };
    gitAuthorName({ path }).then(
      (name) => show({ name: name?.trim() ?? '' }),
      () => show({ name: '' }),
    );
    return () => {
      isCurrent = false;
    };
  }, [hasName, path]);

  if (hasName) {
    return { name: saved, isFromGit: false };
  }
  const name = found !== null && found.path === path ? found.name : '';
  return { name, isFromGit: name !== '' };
};
