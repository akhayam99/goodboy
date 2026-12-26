import {
  AnchoredLayer,
  AnchoredPopover,
  Button,
  cn,
  FLOATING_SURFACE,
  ShellRailItem,
  useDropdown,
} from '@goodboy/ui';
import {
  useAppStore,
  useAttentionElsewhere,
  useCurrentWorkspace,
  useHasUnreadElsewhere,
} from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { folderCountLabel } from '../../folderCountLabel';
import { WorkspaceSwitcher } from '../WorkspaceSwitcher';
import { useWorkspaceSwitchState } from './useWorkspaceSwitchState';
import { WorkspaceBarButton } from './WorkspaceBarButton';
import { WorkspaceTileGlyph } from './WorkspaceTileGlyph';
import { workspaceMarkOf } from './workspaceMarkOf';

type Props = {
  readonly isCurrent: boolean;
  readonly place?: 'sidebar' | 'bar';
};

export const WorkspaceIdentityRow = ({ isCurrent, place = 'sidebar' }: Props) => {
  const currentWorkspace = useCurrentWorkspace();
  const subtitle = useAppStore((state) =>
    folderCountLabel({ projects: state.projects, workspaceId: currentWorkspace?.id ?? null }),
  );
  const { switchingToName, failure, retry } = useWorkspaceSwitchState();
  const hasUnreadElsewhere = useHasUnreadElsewhere(currentWorkspace?.id ?? null);
  const elsewhere = useAttentionElsewhere({ currentId: currentWorkspace?.id ?? null });
  const dropdown = useDropdown({
    side: 'bottom',
    align: 'start',
    width: 'w-90',
    expectedWidth: 360,
    expectedHeight: 360,
    openEvent: 'goodboy:open-workspace-switcher',
  });

  if (!currentWorkspace) {
    return null;
  }

  const mark = workspaceMarkOf({ count: elsewhere.count, hasUnreadElsewhere });
  const label = `Switch workspace: ${currentWorkspace.name}`;
  const tooltip = `${currentWorkspace.name}, ${subtitle}`;

  return (
    <div data-workspace-mark="" className={place === 'bar' ? 'flex shrink-0' : 'w-full'}>
      <AnchoredPopover
        dropdown={dropdown}
        role="dialog"
        ariaLabel="Switch or open a workspace"
        anchorClassName={place === 'bar' ? undefined : 'w-full'}
        hasBackdrop
        bodyClassName="max-h-[min(24.75rem,calc(100vh-12rem))]"
        trigger={
          place === 'bar' ? (
            <WorkspaceBarButton
              label={label}
              tooltip={tooltip}
              mark={mark}
              isExpanded={dropdown.open}
              isBusy={switchingToName !== null}
              onSelect={dropdown.toggle}
            />
          ) : (
            <ShellRailItem
              id="workspace"
              icon={WorkspaceTileGlyph}
              label={label}
              word={switchingToName ?? currentWorkspace.name}
              tooltip={tooltip}
              shortcut="workspace.switcher"
              mark={mark}
              hasPopup="dialog"
              isExpanded={dropdown.open}
              isBusy={switchingToName !== null}
              isCurrent={isCurrent}
              isStandIn
              canReselect
              onSelect={dropdown.toggle}
            />
          )
        }
      >
        <WorkspaceSwitcher onClose={dropdown.close} />
      </AnchoredPopover>
      {failure !== null ? (
        <AnchoredLayer side="right" className={cn(FLOATING_SURFACE, 'px-2 py-1')}>
          <div role="alert" className="flex items-center gap-2 text-meta text-danger">
            <span>{failure}</span>
            <Button size="sm" variant="ghost" onClick={retry}>
              {NAMES.retry}
            </Button>
          </div>
        </AnchoredLayer>
      ) : null}
    </div>
  );
};
