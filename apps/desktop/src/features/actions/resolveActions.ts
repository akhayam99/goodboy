import type { FactReads } from '../../shared/lib/factRead';
import { ALL_READ } from '../../shared/lib/allRead';
import { isActionDrawn } from './isActionDrawn';
import {
  ACTION_GROUPS,
  type ActionDefinition,
  type ActionViewing,
  type ResolvedAction,
} from './types';

type Params<F> = {
  readonly definitions: ReadonlyArray<ActionDefinition<F>>;
  readonly facts: F;
  readonly viewing?: ActionViewing | null;
  readonly reads?: FactReads;
};

const groupRank = ({ group }: { readonly group: ResolvedAction['group'] }): number =>
  ACTION_GROUPS.indexOf(group);

const resolveOne = <F>({
  definition,
  facts,
}: {
  readonly definition: ActionDefinition<F>;
  readonly facts: F;
}): ResolvedAction => {
  const label =
    typeof definition.label === 'string' ? definition.label : definition.label({ facts });
  const menuLabel =
    typeof definition.menuLabel === 'function'
      ? definition.menuLabel({ facts })
      : definition.menuLabel;
  const placement =
    typeof definition.placement === 'function'
      ? definition.placement({ facts })
      : definition.placement;
  return {
    id: definition.id,
    label,
    ...(menuLabel !== undefined && { menuLabel }),
    ...(placement !== undefined && { placement }),
    shortLabel: definition.shortLabel?.({ facts }) ?? label,
    ariaLabel: definition.ariaLabel?.({ facts }) ?? null,
    icon: definition.iconOf?.({ facts }) ?? definition.icon,
    iconClassName: definition.iconClassName ?? null,
    group: definition.group,
    ...(definition.submenu !== undefined && { submenu: definition.submenu }),
    slot: definition.slot?.({ facts }) ?? 'menu',
    ...(definition.isSecondary !== undefined && { isSecondary: definition.isSecondary({ facts }) }),
    pendingLabel: definition.pendingLabel?.({ facts }) ?? null,
    doneLabel: definition.doneLabel?.({ facts }) ?? null,
    ...(definition.doneTo !== undefined && { doneTo: definition.doneTo({ facts }) }),
    shortcut: definition.shortcut ?? null,
    preview: definition.preview?.({ facts }) ?? null,
    description: definition.description?.({ facts }) ?? null,
    blockedReason: definition.blockedReason?.({ facts }) ?? null,
    confirm: definition.confirm?.({ facts }) ?? null,
    isUndoable: definition.isUndoable === true,
    choices: definition.choices?.({ facts }) ?? null,
    isBusy: definition.isBusy?.({ facts }) ?? false,
  };
};

export const resolveActions = <F>({
  definitions,
  facts,
  viewing = null,
  reads = ALL_READ,
}: Params<F>): ReadonlyArray<ResolvedAction> =>
  definitions
    .filter((definition) => isActionDrawn({ definition, facts, viewing, reads }))
    .map((definition, index) => ({ resolved: resolveOne({ definition, facts }), index }))
    .sort(
      (a, b) =>
        groupRank({ group: a.resolved.group }) - groupRank({ group: b.resolved.group }) ||
        a.index - b.index,
    )
    .map(({ resolved }) => resolved);
