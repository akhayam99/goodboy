import { ArrowDown, ArrowUp } from '@goodboy/ui/icons';
import { Button, FLOATING_SURFACE, ICON_SIZE, StatusDot, appScrollIntoView, cn } from '@goodboy/ui';
import { releaseFollowAt } from '../../../chat/releaseFollowAt';
import type { OffscreenDecision } from '../../hooks/useDecisionOffscreen';

type Props = {
  readonly decision: OffscreenDecision;
  readonly moreCount: number;
  readonly onSuspendAnchor: () => void;
};

export const DecisionHook = ({ decision, moreCount, onSuspendAnchor }: Props) => {
  const { view, isAbove } = decision;
  const Arrow = isAbove ? ArrowUp : ArrowDown;
  const go = () => {
    onSuspendAnchor();
    releaseFollowAt({ element: view.element });
    appScrollIntoView({ element: view.element, behavior: 'smooth', block: 'center' });
    view.element.focus({ preventScroll: true });
  };
  return (
    <div className={cn(FLOATING_SURFACE, 'pointer-events-auto')}>
      <Button
        variant="ghost"
        size="md"
        data-decision-hook={view.id}
        onClick={go}
        className="w-full justify-start rounded-lg"
      >
        <StatusDot tone="warning" size="sm" />
        <span className="min-w-0 flex-1 truncate text-left text-ui font-normal">{view.short}</span>
        {moreCount > 0 ? (
          <span className="shrink-0 text-meta font-normal tabular-nums text-faint-foreground">
            {`${moreCount} more`}
          </span>
        ) : null}
        <Arrow size={ICON_SIZE.control} aria-hidden className="shrink-0 text-muted-foreground" />
      </Button>
    </div>
  );
};
