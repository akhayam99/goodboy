import { useRef, useState } from 'react';
import type { Project } from '@goodboy/types';
import { Button, ListItemMotion, PopoverPin, useListMotion } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { RepoStatus } from '../../hooks/useRepoStatus';
import { openWorkspacePage } from '../../openWorkspacePage';
import { RepoCheckButton } from '../RepoStatus/RepoCheckButton';
import { RepoPullButton } from '../RepoStatus/RepoPullButton';
import { repoCheckLineOf } from '../RepoStatus/repoCheckLineOf';
import { RepoPullRow } from './RepoPullRow';
import { usePanelFocus } from './usePanelFocus';
import { useHeldProjects } from './useHeldProjects';

type Props = {
  readonly status: RepoStatus;
  readonly onClose: () => void;
};

const OPEN_PROJECTS = 'Open projects';
const NOTHING_LEFT = 'Nothing left to pull';

export const RepoPullPanel = ({ status, onClose }: Props) => {
  const { behind, behindProjects, isChecking, checkedAt } = status;
  const [isPointerInside, setIsPointerInside] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const projects = useAppStore((state) => state.projects);
  const heldIds = useHeldProjects({
    behindIds: behindProjects.map((project) => project.id),
    isHeld: isPointerInside,
  });
  const entries = useListMotion<Project>({
    items: heldIds.flatMap((id) => {
      const project = projectById(projects, id);
      return project === undefined ? [] : [{ key: id, value: project }];
    }),
    resetKey: 'repo-pull',
  });
  usePanelFocus({ panelRef });

  return (
    <div ref={panelRef} className="contents">
      <PopoverPin edge="start">
        <div className="flex min-h-10 items-center gap-tight px-3 py-2">
          <span role="status" className="min-w-0 flex-1 truncate text-heading text-foreground">
            {behind.behindCount === 0 ? NOTHING_LEFT : behind.name}
          </span>
          <RepoPullButton status={status} />
        </div>
      </PopoverPin>
      <ul
        aria-label="Projects to pull"
        onPointerEnter={() => setIsPointerInside(true)}
        onPointerLeave={() => setIsPointerInside(false)}
        className="flex flex-col"
      >
        {entries.map(({ key, value, phase }) => {
          const row = status.rows.get(value.id);
          return row === undefined ? null : (
            <li key={key}>
              <ListItemMotion phase={phase}>
                <RepoPullRow project={value} row={row} status={status} onClose={onClose} />
              </ListItemMotion>
            </li>
          );
        })}
      </ul>
      <PopoverPin edge="end">
        <div className="flex min-h-10 items-center gap-1 px-3 py-2">
          <span className="min-w-0 truncate text-meta text-muted-foreground">
            {repoCheckLineOf({ isChecking, checkedAt })}
          </span>
          <RepoCheckButton status={status} />
          <span className="flex-1" />
          <Button
            variant="quiet"
            size="xs"
            isFlush
            onClick={() => {
              onClose();
              openWorkspacePage({ section: 'projects' });
            }}
          >
            {OPEN_PROJECTS}
          </Button>
        </div>
      </PopoverPin>
    </div>
  );
};
