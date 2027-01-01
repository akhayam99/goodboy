import { useEffect, useMemo, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Tooltip } from '@goodboy/ui';
import { tildePath } from '../../../../../shared/components/NewWorkspaceForm/tildePath';
import { homeFolder } from '../../../../../shared/lib/homeFolder';
import { useDraftProjects } from '../WhereChip/useDraftProjects';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type CutParams = {
  readonly path: string;
};

const cutBeforeLastFolder = ({ path }: CutParams): readonly [string, string] => {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return at <= 0 ? ['', path] : [path.slice(0, at), path.slice(at)];
};

export const StartFolderLine = ({ workspaceId }: Props) => {
  const { projects, projectIds } = useDraftProjects({ workspaceId });
  const [home, setHome] = useState<string | null>(null);
  const folders = useMemo(() => {
    const picked = projects.filter((project) => projectIds.includes(project.id));
    const places = picked.length > 0 ? picked : projects;
    return places.every((project) => project.kind === 'folder') ? places : [];
  }, [projectIds, projects]);
  const hasFolders = folders.length > 0;

  useEffect(() => {
    if (!hasFolders) {
      return;
    }
    let isCurrent = true;
    void homeFolder().then((found) => {
      if (isCurrent) {
        setHome(found);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [hasFolders]);

  const [first] = folders;
  if (first === undefined) {
    return null;
  }
  if (folders.length > 1) {
    return <p className="text-meta text-muted-foreground">Works in {folders.length} folders</p>;
  }
  const [before, last] = cutBeforeLastFolder({ path: tildePath({ path: first.rootPath, home }) });
  return (
    <p className="flex min-w-0 items-baseline gap-1 text-meta text-muted-foreground">
      <span className="shrink-0">Works in</span>
      <Tooltip content={first.rootPath} anchorClassName="min-w-0">
        <span className="flex min-w-0 text-code text-foreground">
          <span className="min-w-0 truncate">{before}</span>
          <span className="max-w-full shrink-0 truncate">{last}</span>
        </span>
      </Tooltip>
    </p>
  );
};
