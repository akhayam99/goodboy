import { useEffect, useState } from 'react';
import { Terminal } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { selectTerminalWorkspaceFolder } from '../../../../store/slices/terminal/selectors';

import { homeFolder } from '../../../../shared/lib/homeFolder';
import { usePickFolder } from '../../../../shared/hooks/usePickFolder';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type SaveParams = {
  readonly next: string | null;
};

export const WorkspaceTerminalFolderRow = ({ workspaceId }: Props) => {
  const projects = useAppStore((state) => state.projects);
  const override = useAppStore((state) => state.terminalFolderOverrides[workspaceId] ?? null);
  const loadTerminalWorkspaceFolder = useAppStore((state) => state.loadTerminalWorkspaceFolder);
  const setTerminalWorkspaceFolder = useAppStore((state) => state.setTerminalWorkspaceFolder);
  const reportError = useAppStore((state) => state.reportError);
  const pickFolder = usePickFolder();
  const [home, setHome] = useState<string | null>(null);
  const pressed = usePressed();
  const isBusy = pressed.pressedKey !== null;
  const isOverridden = override !== null && override.trim() !== '';
  const folder = selectTerminalWorkspaceFolder({
    state: {
      projects,
      terminalFolderOverrides: override === null ? {} : { [workspaceId]: override },
    },
    workspaceId,
    home,
  });

  useEffect(() => {
    void loadTerminalWorkspaceFolder({ workspaceId });
  }, [loadTerminalWorkspaceFolder, workspaceId]);

  useEffect(() => {
    let isCurrent = true;
    void homeFolder().then((found) => {
      if (isCurrent) {
        setHome(found);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const save = async ({ next }: SaveParams): Promise<void> => {
    try {
      await setTerminalWorkspaceFolder({ workspaceId, folder: next });
    } catch (error) {
      void reportError({
        title: "Couldn't save the terminal folder",
        error,
        recovery: NOTHING_CHANGED,
      });
    }
  };

  const change = async (): Promise<void> => {
    const picked = await pickFolder();
    if (picked === null) {
      return;
    }
    await save({ next: picked });
  };

  return (
    <div
      role="group"
      aria-label="Terminal folder"
      className="flex h-8 min-w-0 items-center gap-2 pl-2"
    >
      <Terminal size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
      <span className="shrink-0 text-meta text-muted-foreground">Terminal folder</span>
      <span className="min-w-0 flex-1 truncate text-code text-meta text-foreground">
        {folder ?? 'No folder yet'}
      </span>
      {isOverridden ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={isBusy}
          isBusy={pressed.pressedKey === 'default'}
          onClick={() => void pressed.press({ key: 'default', task: () => save({ next: null }) })}
        >
          Use the default
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        disabled={isBusy}
        isBusy={pressed.pressedKey === 'change'}
        onClick={() => void pressed.press({ key: 'change', task: change })}
      >
        Change
      </Button>
    </div>
  );
};
