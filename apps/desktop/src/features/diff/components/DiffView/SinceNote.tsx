import { Button } from '@goodboy/ui';
import { useNow } from '../../../../shared/hooks/useNow';
import { countNoun } from '../../../../shared/utils/countNoun';
import { formatAdaptiveAge } from '../../../../shared/utils/time/formatAdaptiveAge';
import type { SinceViewed } from '../../hooks/useSinceViewed';

type Props = {
  readonly view: SinceViewed;
  readonly hiddenComments: number;
};

const AGE_TICK_MS = 60_000;

export const SinceNote = ({ view, hiddenComments }: Props) => {
  const now = useNow(AGE_TICK_MS);
  if (view.kind !== 'since' && view.kind !== 'unknown') {
    return null;
  }
  const isSince = view.kind === 'since';
  const age = view.at === null ? '' : `, ${formatAdaptiveAge({ at: view.at, now })}`;
  return (
    <div
      data-since-note=""
      className="flex min-h-7 min-w-0 items-center justify-between gap-default text-meta text-muted-foreground"
    >
      <span>{isSince ? `New since you looked${age}` : `Changed since you looked${age}`}</span>
      {isSince ? (
        <span className="flex min-w-0 items-center gap-tight">
          {hiddenComments === 0 ? null : (
            <span>{countNoun({ count: hiddenComments, one: 'comment' })} in the whole change</span>
          )}
          <Button size="xs" variant="ghost" onClick={view.showWhole}>
            Show the whole change
          </Button>
        </span>
      ) : null}
    </div>
  );
};
