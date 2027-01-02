import { useActionEnv } from '../../useActionEnv';
import { useObjectActions } from '../../useObjectActions';
import { toMenuEntries } from '../../toMenuEntries';
import { LoneVerbButton } from './LoneVerbButton';
import { ObjectOverflowTrigger, type ObjectOverflowMenuProps } from './ObjectOverflowTrigger';
import { visibleActionsOf } from './visibleActionsOf';

const NO_OMISSIONS: ReadonlyArray<string> = [];
const DEFAULT_MIN_DRAWN_ENTRIES = 2;

export const GuardedObjectOverflowMenu = (props: ObjectOverflowMenuProps) => {
  const {
    target,
    anchorKey = null,
    viewing = null,
    omit = NO_OMISSIONS,
    relabel = null,
    size = 'compact',
    disabled: isDisabled = false,
    isVerbWhenLone = false,
    minEntries = DEFAULT_MIN_DRAWN_ENTRIES,
  } = props;
  const env = useActionEnv({ origin: 'overflow', anchorKey, viewing });
  const { actions, run } = useObjectActions({ target, env });
  const visible = visibleActionsOf({ actions, omit, relabel });
  const drawn = toMenuEntries({ actions: visible, env, run, pool: actions }).filter(
    (entry) => entry.kind === 'item',
  );
  const lone =
    isVerbWhenLone && drawn.length === 1
      ? visible.find((action) => action.id === drawn[0]?.key)
      : undefined;

  if (lone !== undefined && lone.choices === null) {
    return (
      <LoneVerbButton
        action={lone}
        size={size}
        isDisabled={isDisabled}
        onRun={() => run({ actionId: lone.id })}
      />
    );
  }

  if (drawn.length < minEntries) {
    return null;
  }

  return <ObjectOverflowTrigger {...props} />;
};
