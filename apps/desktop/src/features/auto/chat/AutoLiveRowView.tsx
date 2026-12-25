import { TruncatedText, cn } from '@goodboy/ui';
import { TailClock } from '../../live-state/TailClock';
import { TailGlyph } from '../../live-state/TailGlyph';
import type { AutoLiveRowFacts } from './autoLiveRowOf';

type Props = {
  readonly facts: AutoLiveRowFacts;
};

export const AutoLiveRowView = ({ facts }: Props) => (
  <div
    role="status"
    aria-live="polite"
    data-auto-live-row=""
    data-live-state={facts.state}
    className="flex min-h-7 min-w-0 items-center gap-tight text-ui"
  >
    <span className="flex h-5 w-7 shrink-0 items-center justify-center" aria-hidden>
      <TailGlyph state={facts.state} />
    </span>
    <TruncatedText
      className={cn(
        'min-w-0',
        facts.state === 'working'
          ? 'motion-safe:text-shimmer text-foreground'
          : 'text-muted-foreground',
      )}
    >
      {facts.phrase}
    </TruncatedText>
    <TailClock
      startedAt={facts.startedAt}
      stepAgentId={null}
      isRunning={facts.state === 'working'}
    />
  </div>
);
