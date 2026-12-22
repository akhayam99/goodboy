import { useState, type ReactNode } from 'react';
import {
  AnchoredPopover,
  Button,
  Checkbox,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { nounFor } from '../../../../shared/utils/nounFor';
import type { RebasePick } from '../../../suggestions/types';

type TriggerParams = {
  readonly isOpen: boolean;
  readonly toggle: () => void;
};

type Props = {
  readonly pick: RebasePick;
  readonly trigger: (params: TriggerParams) => ReactNode;
};

type ToggleParams = {
  readonly id: string;
  readonly isChecked: boolean;
};

const FAILURE_TITLE = "Couldn't rebase the branches";
const REBASE_ACTION_ID = 'rebase-selected';
const BUSY_MESSAGE = 'Another rebase is already running in this session.';

export const MoveRebasePicker = ({ pick, trigger }: Props) => {
  const { sessionId, track } = pick;
  const targets = pick.targets.filter((target) => target.conflictCount === undefined);
  const dropdown = useDropdown({
    align: 'start',
    width: POPOVER_WIDTH_CLASS.wide,
    expectedWidth: POPOVER_WIDTH_PX.wide,
  });
  const { open: isOpen, close, toggle } = dropdown;
  const [unpicked, setUnpicked] = useState<ReadonlySet<string>>(() => new Set());
  const isRunning = useAppStore((state) => state.rebaseAllRuns[sessionId]?.phase === 'running');
  const chosen = targets.filter((target) => !unpicked.has(target.id));
  const label = `Rebase ${chosen.length} ${nounFor({ count: chosen.length, one: 'branch', many: 'branches' })}`;

  const toggleTarget = ({ id, isChecked }: ToggleParams): void => {
    setUnpicked((current) => {
      const next = new Set(current);
      if (isChecked) {
        next.delete(id);
        return next;
      }
      next.add(id);
      return next;
    });
  };

  const run = async (): Promise<void> => {
    const state = useAppStore.getState();
    try {
      const outcome = await state.rebaseAll({
        sessionId,
        mountIds: chosen.map((target) => target.mountId),
        shouldTidy: false,
      });
      const run = useAppStore.getState().rebaseAllRuns[sessionId];
      const failures =
        run === undefined
          ? []
          : [
              ...run.branches
                .filter((branch) => branch.state === 'failed' && branch.message !== null)
                .map((branch) => `${branch.branch}: ${branch.message}`),
              ...(run.error === null ? [] : [run.error]),
            ];
      if (failures.length > 0) {
        void state.reportError({
          recovery: CHECK_STATE,
          title: FAILURE_TITLE,
          error: new Error(failures.join('\n')),
          sessionId,
        });
        return;
      }
      if (outcome === 'busy') {
        void state.reportError({
          recovery: CHECK_STATE,
          title: FAILURE_TITLE,
          error: new Error(BUSY_MESSAGE),
          sessionId,
        });
      }
    } catch (error: unknown) {
      void state.reportError({ recovery: CHECK_STATE, title: FAILURE_TITLE, error, sessionId });
    }
  };

  const start = (): void => {
    close();
    void track({ actionId: REBASE_ACTION_ID, task: run });
  };

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Branches to rebase"
      hasBackdrop
      anchorClassName="flex min-w-0 items-center"
      trigger={trigger({ isOpen, toggle })}
    >
      <div data-rebase-picker="" className="flex min-w-0 flex-col gap-tight p-default">
        <ul className="flex min-w-0 flex-col">
          {targets.map((target) => (
            <li key={target.id} className="flex min-w-0 items-center">
              <Checkbox
                checked={!unpicked.has(target.id)}
                onChange={(isChecked) => toggleTarget({ id: target.id, isChecked })}
                label={
                  <span className="flex min-w-0 items-baseline gap-tight">
                    <span className="truncate text-ui text-foreground">{target.projectName}</span>
                    <span className="truncate text-meta text-muted-foreground">
                      {target.branch}, {target.behind} behind {target.baseBranch}
                    </span>
                  </span>
                }
              />
            </li>
          ))}
        </ul>
        <div className="flex min-w-0 items-center justify-end gap-tight">
          <Button size="sm" variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primary"
            isBusy={isRunning}
            disabled={chosen.length === 0}
            onClick={start}
          >
            {label}
          </Button>
        </div>
      </div>
    </AnchoredPopover>
  );
};
