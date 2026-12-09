import { useEffect } from 'react';
import {
  AnchoredPopover,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  SHELL_RAIL_POPOVER,
  useDropdown,
} from '@goodboy/ui';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { SessionsCard } from './SessionsCard';
import { SessionsPanel } from './SessionsPanel';
import { SessionsTrigger } from './SessionsTrigger';

const EXPECTED_HEIGHT_PX = 640;

type Props = {
  readonly moreCount: number;
};

export const SessionsPopover = ({ moreCount }: Props) => {
  const workspace = useCurrentWorkspace();
  const dropdown = useDropdown({
    ...SHELL_RAIL_POPOVER,
    width: POPOVER_WIDTH_CLASS.studio,
    expectedWidth: POPOVER_WIDTH_PX.studio,
    expectedHeight: EXPECTED_HEIGHT_PX,
  });
  const { close, toggle } = dropdown;
  const closeSessionsCard = useAppStore((state) => state.closeSessionsCard);
  const isOpen = dropdown.open;
  useEffect(() => {
    if (isOpen) {
      void closeSessionsCard();
    }
  }, [isOpen, closeSessionsCard]);
  const hasWorkspace = workspace !== null && workspace !== undefined;
  useShortcut('sessions.toggle', toggle, hasWorkspace);
  if (!hasWorkspace) {
    return null;
  }
  return (
    <>
      <AnchoredPopover
        dropdown={dropdown}
        role="dialog"
        ariaLabel="Sessions"
        className="overflow-y-hidden"
        anchorClassName="w-full"
        trigger={<SessionsTrigger isOpen={dropdown.open} moreCount={moreCount} onToggle={toggle} />}
      >
        <SessionsPanel workspaceId={workspace.id} onClose={close} />
      </AnchoredPopover>
      <SessionsCard
        anchorRef={dropdown.containerRef}
        isSessionsOpen={dropdown.open}
        onShow={toggle}
      />
    </>
  );
};
