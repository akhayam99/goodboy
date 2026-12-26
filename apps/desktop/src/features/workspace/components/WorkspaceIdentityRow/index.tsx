import {
  AnchoredLayer,
  AnchoredPopover,
  Button,
  cn,
  FLOATING_SURFACE,
  SHELL_RAIL_POPOVER,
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
import { useRepoEntries } from '../../hooks/useRepoEntries';
import { RepoEntry } from '../RepoEntry';
import { repoEntryFactsOf } from '../RepoEntry/repoEntryFactsOf';
import { WorkspaceSwitcher } from '../WorkspaceSwitcher';
import { useWorkspaceSwitchState } from './useWorkspaceSwitchState';
import { WorkspaceDoorRows } from './WorkspaceDoorRows';
import { WorkspaceTileGlyph } from './WorkspaceTileGlyph';
import { workspaceMarkOf } from './workspaceMarkOf';

type Props = {
  readonly isCurrent: boolean;
  readonly isStandIn: boolean;
  readonly onOpenHome: () => void;
  readonly onOpenImpact: () => void;
};

export const WorkspaceIdentityRow = ({ isCurrent, isStandIn, onOpenHome, onOpenImpact }: Props) => {
  const currentWorkspace = useCurrentWorkspace();
  const subtitle = useAppStore((state) =>
    folderCountLabel({ projects: state.projects, workspaceId: currentWorkspace?.id ?? null }),
  );
  const { switchingToName, failure, retry } = useWorkspaceSwitchState();
  const hasUnreadElsewhere = useHasUnreadElsewhere(currentWorkspace?.id ?? null);
  const elsewhere = useAttentionElsewhere({ currentId: currentWorkspace?.id ?? null });
  const entries = useRepoEntries({ workspaceId: currentWorkspace?.id ?? null });
  const behind = repoEntryFactsOf({ entries });
  const dropdown = useDropdown({
    ...SHELL_RAIL_POPOVER,
    width: 'w-96',
    expectedWidth: 340,
    expectedHeight: 560,
    openEvent: 'goodboy:open-workspace-switcher',
  });

  if (!currentWorkspace) {
    return null;
  }

  const mark = workspaceMarkOf({
    count: elsewhere.count,
    tone: elsewhere.tone,
    hasUnreadElsewhere,
    behind,
  });

  return (
    <div data-workspace-mark="" className="w-full">
      <AnchoredPopover
        dropdown={dropdown}
        role="dialog"
        ariaLabel="Switch or open a workspace"
        anchorClassName="w-full"
        hasBackdrop
        bodyClassName="max-h-[min(40rem,calc(100vh-2rem))]"
        trigger={
          <ShellRailItem
            id="workspace"
            icon={WorkspaceTileGlyph}
            label={`Switch workspace: ${currentWorkspace.name}`}
            word={switchingToName ?? currentWorkspace.name}
            tooltip={`${currentWorkspace.name}, ${subtitle}`}
            shortcut="workspace.switcher"
            mark={mark}
            hasPopup="dialog"
            isExpanded={dropdown.open}
            isBusy={switchingToName !== null}
            isCurrent={isCurrent}
            isStandIn={isStandIn}
            canReselect
            onSelect={dropdown.toggle}
          />
        }
      >
        <WorkspaceSwitcher
          onClose={dropdown.close}
          sections={
            <>
              <WorkspaceDoorRows
                onOpenHome={onOpenHome}
                onOpenImpact={onOpenImpact}
                onClose={dropdown.close}
              />
              <RepoEntry workspaceId={currentWorkspace.id} />
            </>
          }
        />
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
