import { useLayoutEffect, useRef } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { AnchoredPopover, RailCountButton, useDropdown } from '@goodboy/ui';
import { ArrowDownToLine } from '@goodboy/ui/icons';
import { useRepoStatus } from '../../hooks/useRepoStatus';
import { RepoPullPanel } from './RepoPullPanel';

type Place = 'sidebar' | 'bar';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly place: Place;
  readonly isOnPill?: boolean;
};

const NEIGHBOUR = {
  sidebar: '[data-shell-rail-item="workspacePage"]',
  bar: '[data-workspace-mark] button',
} as const satisfies Record<Place, string>;

const PANEL_WIDTH = 360;
const PANEL_HEIGHT = 360;

export const RepoPullBadge = ({ workspaceId, place, isOnPill = false }: Props) => {
  const isOpenRef = useRef(false);
  const status = useRepoStatus({ workspaceId, isWatched: () => isOpenRef.current });
  const dropdown = useDropdown({
    align: 'start',
    width: 'w-90',
    expectedWidth: PANEL_WIDTH,
    expectedHeight: PANEL_HEIGHT,
  });
  const { behind, pullingCount, refusedCount } = status;
  const isShown = dropdown.open || behind.behindCount > 0;
  const wasShownRef = useRef(isShown);

  useLayoutEffect(() => {
    isOpenRef.current = dropdown.open;
    return () => {
      isOpenRef.current = false;
    };
  }, [dropdown.open]);

  useLayoutEffect(() => {
    if (wasShownRef.current && !isShown && document.activeElement === document.body) {
      document.querySelector<HTMLElement>(NEIGHBOUR[place])?.focus();
    }
    wasShownRef.current = isShown;
  }, [isShown, place]);

  if (!isShown) {
    return null;
  }

  const hasRefused = refusedCount > 0;
  const refused = hasRefused ? [`${refusedCount} couldn't be pulled`] : [];
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Projects to pull"
      bodyClassName="max-h-[min(24.75rem,calc(100vh-12rem))]"
      trigger={
        <RailCountButton
          id="repo-pull"
          icon={ArrowDownToLine}
          count={behind.behindCount}
          label={[behind.name, ...refused].join(', ')}
          tooltip={[behind.sentence, ...refused].join('. ')}
          tone={hasRefused ? 'warning' : 'unread'}
          isRunning={pullingCount > 0}
          isExpanded={dropdown.open}
          isOnPill={isOnPill}
          onSelect={dropdown.toggle}
        />
      }
    >
      <RepoPullPanel status={status} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
