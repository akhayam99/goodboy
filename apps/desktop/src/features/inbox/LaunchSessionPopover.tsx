import { useEffect, useState } from 'react';
import { Rocket } from '@goodboy/ui/icons';
import { AnchoredPopover, Button, ICON_SIZE, Kbd, useDropdown } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';

import { shortcutGlyphs } from '../../shared/keyboard/registry';
import { NAMES } from '../../shared/utils/names';
import { LaunchSessionPanel } from '../integrations/components/LaunchSessionPanel';
import type { LaunchMount } from './launchMountFor';
import type { LaunchSpec } from './launchSpecFor';

const startASessionLabel = `${NAMES.start} a session`;

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly spec: LaunchSpec;
  readonly label: string;
  readonly openRequest: number;
  readonly onLaunched: () => void;
  readonly mount?: LaunchMount | null;
  readonly look?: 'record' | 'dock';
};

export const LaunchSessionPopover = ({
  workspaceId,
  spec,
  label,
  openRequest,
  onLaunched,
  mount = null,
  look = 'record',
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const dropdown = useDropdown({
    control: { isOpen, onChange: ({ isOpen: isNextOpen }) => setIsOpen(isNextOpen) },
    align: 'start',
    width: 'w-96',
    expectedHeight: 320,
  });

  useEffect(() => {
    if (openRequest === 0) {
      return;
    }
    setIsOpen(true);
    setFocusRequest((current) => current + 1);
  }, [openRequest]);

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={startASessionLabel}
      className="p-2"
      anchorClassName="min-w-0 max-w-full"
      trigger={
        <Button
          size="sm"
          className="min-w-0 max-w-full"
          variant={look === 'dock' ? 'secondary' : 'primary'}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => {
            dropdown.toggle();
            setFocusRequest((current) => current + 1);
          }}
        >
          <Rocket size={ICON_SIZE.row} aria-hidden className="shrink-0 @max-[320px]:hidden" />
          <span className="min-w-0 truncate">{label}</span>
          {look === 'dock' ? null : (
            <Kbd look="inline" isOnTone aria-hidden>
              {shortcutGlyphs('list.open')}
            </Kbd>
          )}
        </Button>
      }
    >
      <LaunchSessionPanel
        workspaceId={workspaceId}
        linkedSessionId={null}
        goalSeed={spec.goalSeed}
        seedTitle={spec.title ?? null}
        externalTask={spec.externalTask}
        startLabel={label}
        briefSource={spec.briefSource}
        onClose={() => {
          setIsOpen(false);
          onLaunched();
        }}
        focusRequest={focusRequest}
        mount={mount}
      />
    </AnchoredPopover>
  );
};
