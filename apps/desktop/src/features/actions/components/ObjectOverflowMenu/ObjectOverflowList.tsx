import { useCallback, useEffect, useMemo, useState } from 'react';
import { MenuList, type MenuEntry } from '@goodboy/ui';
import { keepRowFocus } from '../../keepRowFocus';
import { useActionEnv } from '../../useActionEnv';
import { useObjectActions } from '../../useObjectActions';
import { toMenuEntries } from '../../toMenuEntries';
import { useObjectRun } from '../../hooks/useObjectRun';
import { useRelatedEntry } from '../../hooks/useRelatedEntry';
import { withRelatedEntry } from '../../withRelatedEntry';
import type { RelatedMenu } from '../../relatedMenu';
import type { ActionListOf, ActionMenuBehavior, ActionViewing, ObjectTarget } from '../../types';
import type { OnArm } from '../../../../shared/components/HeaderConfirm/armedAction';
import { readingEntriesOf } from './readingEntriesOf';
import { visibleActionsOf } from './visibleActionsOf';

const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];

type RunParams = {
  readonly actionId: string;
  readonly choice?: string | null;
};

type Props = ActionMenuBehavior & {
  readonly target: ObjectTarget;
  readonly label: string;
  readonly anchorKey: string | null;
  readonly omit: ReadonlyArray<string>;
  readonly only?: ReadonlyArray<string> | null;
  readonly relabel?: ReadonlyMap<string, string> | null;
  readonly onlyOf?: ActionListOf;
  readonly onClose: () => void;
  readonly viewing?: ActionViewing | null;
  readonly onArm?: OnArm | undefined;
  readonly leading?: ReadonlyArray<MenuEntry>;
  readonly trailing?: ReadonlyArray<MenuEntry>;
  readonly related?: RelatedMenu | null;
};

export const ObjectOverflowList = ({
  target,
  label,
  anchorKey,
  omit,
  only = null,
  relabel = null,
  onlyOf,
  onClose,
  viewing = null,
  onArm,
  onPreview,
  track,
  isHeld,
  leading = NO_ENTRIES,
  trailing = NO_ENTRIES,
  related = null,
}: Props) => {
  const base = useActionEnv({ origin: 'overflow', anchorKey, viewing });
  const [opener] = useState(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const rowFocus = useMemo(
    () => keepRowFocus({ anchor: opener, showToast: base.showToast }),
    [base.showToast, opener],
  );
  const env = useMemo(() => ({ ...base, showToast: rowFocus.showToast }), [base, rowFocus]);
  const { actions, reading, run: runAction } = useObjectActions({ target, env });
  const busy = useObjectRun({ target });
  const relatedEntries = useRelatedEntry({ related, env });
  const run = useCallback(
    async (params: RunParams) => {
      if (track === undefined) {
        await runAction(params);
        rowFocus.restore();
        return;
      }
      await track({ actionId: params.actionId, task: () => runAction(params) });
      rowFocus.restore();
    },
    [rowFocus, runAction, track],
  );
  useEffect(
    () => () => {
      onPreview?.({ preview: null });
    },
    [onPreview],
  );
  const entries = useMemo((): ReadonlyArray<MenuEntry> => {
    const visible = visibleActionsOf({ actions, omit, only, relabel, onlyOf });
    const drawn = [
      ...withRelatedEntry({
        entries: toMenuEntries({ actions: visible, env, run, onPreview, pool: actions, busy }),
        related: relatedEntries,
      }),
      ...readingEntriesOf({ reading, omit, only }),
    ];
    const held =
      isHeld === undefined
        ? drawn
        : drawn.map((entry): MenuEntry =>
            entry.kind === 'item'
              ? { ...entry, isDisabled: isHeld({ actionId: entry.key }) }
              : entry,
          );
    const base =
      leading.length === 0 || held.length === 0
        ? [...leading, ...held]
        : [...leading, { kind: 'separator' as const, key: 'opening-separator' }, ...held];
    const withTrailing: ReadonlyArray<MenuEntry> =
      trailing.length === 0
        ? base
        : [
            ...base,
            ...(base.length === 0
              ? []
              : [{ kind: 'separator' as const, key: 'dock-panel-separator' }]),
            ...trailing,
          ];
    if (onArm === undefined) {
      return withTrailing;
    }
    return withTrailing.map((entry): MenuEntry => {
      if (entry.kind !== 'item' || entry.confirm == null) {
        return entry;
      }
      const action = visible.find((candidate) => candidate.id === entry.key);
      if (action === undefined) {
        return entry;
      }
      return {
        ...entry,
        confirm: null,
        onSelect: () => onArm({ action, run: () => run({ actionId: action.id }) }),
      };
    });
  }, [
    actions,
    busy,
    env,
    isHeld,
    leading,
    omit,
    onArm,
    onPreview,
    only,
    onlyOf,
    reading,
    relabel,
    relatedEntries,
    run,
    trailing,
  ]);
  return <MenuList label={label} entries={entries} onClose={onClose} />;
};
