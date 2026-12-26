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
import { Wrench } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ANOTHER_ACTION_RUNNING } from '../../../actions/anotherActionRunning';
import { runObjectActionWithOutcome } from '../../../actions/registry';
import { toMenuEntries } from '../../../actions/toMenuEntries';
import { useActionEnv } from '../../../actions/useActionEnv';
import type { ActionControls } from '../../../actions/useActionControls';
import { BRANCH_MENU, BRANCH_PUSH_ROW, type BranchMenuSource } from '../../branchPrimary';

type Props = {
  readonly diffControls: ActionControls;
  readonly pullRequestControls: ActionControls;
  readonly shownIds: ReadonlyArray<string>;
  readonly isRebaseStopOpen: boolean;
  readonly onPush: () => void;
  readonly onChooseComments?: (() => void) | null;
};

const MENU_LABEL = 'Branch actions';
const CHOOSE_COMMENTS = 'Choose the comments to fix…';

export const BranchOverflow = ({
  diffControls,
  pullRequestControls,
  shownIds,
  isRebaseStopOpen,
  onPush,
  onChooseComments = null,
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
    const controlsOf = { pullRequest: pullRequestControls, diff: diffControls } satisfies Record<
      BranchMenuSource,
      ActionControls
    >;
    const groups = BRANCH_MENU.map((rows) =>
      rows.flatMap(({ source, id }) => {
        const controls = controlsOf[source];
        const { target } = controls;
        const action = controls.actions.find((candidate) => candidate.id === id);
        const isDrawn =
          action !== undefined &&
          !shownIds.includes(id) &&
          (id !== BRANCH_PUSH_ROW || action.slot === 'menu' || !isRebaseStopOpen);
        if (target === null || action === undefined || !isDrawn) {
          return [];
        }
        return toMenuEntries({
          actions: [{ ...action, confirm: null }],
          env,
          busy:
            controls.pendingId === null
              ? null
              : { actionId: controls.pendingId, word: null, seconds: controls.pendingSeconds },
          run: async () => {
            if (id === BRANCH_PUSH_ROW) {
              onPush();
              return;
            }
            if (action.pendingLabel === null) {
              await runObjectActionWithOutcome({ target, actionId: id, env });
              return;
            }
            if (controls.heldId !== null && controls.heldId !== id) {
              throw new Error(ANOTHER_ACTION_RUNNING);
            }
            controls.trigger({ actionId: id });
          },
        });
      }),
    ).filter((group) => group.length > 0);
    const shown =
      onChooseComments === null
        ? groups
        : [
            [
              {
                kind: 'item' as const,
                key: 'choose-comments',
                label: CHOOSE_COMMENTS,
                icon: Wrench,
                onSelect: onChooseComments,
              },
            ],
            ...groups,
          ];
    return shown.flatMap((group, index) =>
      index === 0 ? group : [{ kind: 'separator' as const, key: `separator-${index}` }, ...group],
    );
  }, [
    diffControls,
    env,
    onChooseComments,
    onPush,
    pullRequestControls,
    shownIds,
    isRebaseStopOpen,
  ]);

  const isRunning = [diffControls.pendingId, pullRequestControls.pendingId].some(
    (id) => id !== null && !shownIds.includes(id),
  );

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
          isBusy={isRunning}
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
