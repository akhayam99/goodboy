import { useMemo } from 'react';
import {
  AnchoredPopover,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  MenuList,
  MenuTriggerButton,
  menuShapeOf,
  type MenuEntry,
  useDropdown,
} from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ANOTHER_ACTION_RUNNING } from '../../../actions/anotherActionRunning';
import { runObjectActionWithOutcome } from '../../../actions/registry';
import { toMenuEntries } from '../../../actions/toMenuEntries';
import { useActionEnv } from '../../../actions/useActionEnv';
import type { ActionControls } from '../../../actions/useActionControls';
import { BRANCH_MENU_DIFF, BRANCH_MENU_PULL_REQUEST, branchMenuRowsOf } from '../../branchPrimary';

type Props = {
  readonly diffControls: ActionControls;
  readonly pullRequestControls: ActionControls;
  readonly shownIds: ReadonlyArray<string>;
  readonly isRebaseStopOpen: boolean;
  readonly onPush: () => void;
};

const MENU_LABEL = 'Branch actions';
const PUSH_ID = 'diff.push';

export const BranchOverflow = ({
  diffControls,
  pullRequestControls,
  shownIds,
  isRebaseStopOpen,
  onPush,
}: Props) => {
  const dropdown = useDropdown({
    align: 'end',
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 320,
    expectedWidth: 240,
  });
  const env = useActionEnv({ origin: 'overflow' });

  const entries = useMemo((): ReadonlyArray<MenuEntry> => {
    const listed = [
      { controls: pullRequestControls, ids: BRANCH_MENU_PULL_REQUEST },
      { controls: diffControls, ids: BRANCH_MENU_DIFF },
    ].map(({ controls, ids }) => ({
      controls,
      actions: controls.actions.filter(
        (action) =>
          ids.includes(action.id) &&
          !shownIds.includes(action.id) &&
          (action.id !== PUSH_ID || action.slot === 'menu' || !isRebaseStopOpen),
      ),
    }));
    const rows = branchMenuRowsOf({
      ids: listed.flatMap(({ actions }) => actions.map((action) => action.id)),
    });
    const groups = listed.map(({ controls, actions: candidates }) => {
      const { target } = controls;
      const actions = candidates
        .filter((action) => rows.has(action.id))
        .map((action) => ({ ...action, confirm: null }));
      return target === null
        ? []
        : toMenuEntries({
            actions,
            env,
            busy:
              controls.pendingId === null
                ? null
                : { actionId: controls.pendingId, word: null, seconds: controls.pendingSeconds },
            run: async ({ actionId }) => {
              if (actionId === PUSH_ID) {
                onPush();
                return;
              }
              const action = controls.actions.find((candidate) => candidate.id === actionId);
              if (action?.pendingLabel == null) {
                await runObjectActionWithOutcome({ target, actionId, env });
                return;
              }
              if (controls.heldId !== null && controls.heldId !== actionId) {
                throw new Error(ANOTHER_ACTION_RUNNING);
              }
              controls.trigger({ actionId });
            },
          });
    });
    return groups.flatMap((group, index) =>
      index > 0 && group.length > 0 && groups[index - 1]?.length !== 0
        ? [{ kind: 'separator' as const, key: `separator-${index}` }, ...group]
        : group,
    );
  }, [diffControls, env, isRebaseStopOpen, onPush, pullRequestControls, shownIds]);

  if (!menuShapeOf({ entries }).isWorthAMenu) {
    return null;
  }

  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <MenuTriggerButton
          label={MENU_LABEL}
          isOpen={dropdown.open}
          size="control"
          isBusy={entries.some((entry) => entry.kind === 'item' && entry.isBusy === true)}
          onClick={dropdown.toggle}
        >
          <CONCEPT_ICONS.more size={ICON_SIZE.row} aria-hidden />
        </MenuTriggerButton>
      }
    >
      <MenuList label={MENU_LABEL} entries={entries} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
