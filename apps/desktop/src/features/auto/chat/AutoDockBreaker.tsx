import { useState } from 'react';
import { Button, StatusDot } from '@goodboy/ui';
import { actionIntentOf } from '../../actions/actionIntentOf';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { AUTO_STATE_TONE } from './autoStateTone';
import { breakerCardOf } from './breakerCardOf';
import type { AutoTreeActions } from './useAutoTreeActions';

type Props = {
  readonly view: AutoTreeView;
  readonly actions: AutoTreeActions;
};

const TONE = AUTO_STATE_TONE.waitingOnYou;

export const AutoDockBreaker = ({ view, actions }: Props) => {
  const [isRetrying, setIsRetrying] = useState(false);
  const card = breakerCardOf({ view });
  if (card === null) {
    return null;
  }
  const retry = async (): Promise<void> => {
    setIsRetrying(true);
    try {
      await actions.retry({ view });
    } finally {
      setIsRetrying(false);
    }
  };
  return (
    <section
      aria-label={card.title}
      data-breaker-card=""
      className="flex min-w-0 flex-col gap-tight rounded-md border border-border-soft p-default text-meta"
    >
      <div className="flex min-w-0 items-center gap-tight">
        <StatusDot tone={TONE} size="sm" />
        <p className="min-w-0 truncate text-ui text-foreground">{card.title}</p>
      </div>
      <p className="min-w-0 text-muted-foreground">{card.lead}</p>
      <ul className="flex min-w-0 flex-col gap-1 text-foreground">
        {card.lines.map((line) => (
          <li key={line} className="min-w-0">
            {line}
          </li>
        ))}
      </ul>
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button
          variant="primary"
          size="sm"
          intent={actionIntentOf({ verb: card.retryLabel })}
          isBusy={isRetrying}
          busyLabel="Retrying"
          onClick={() => void retry()}
        >
          {card.retryLabel}
        </Button>
        <p className="min-w-0 text-faint-foreground">{card.hint}</p>
      </div>
    </section>
  );
};
