import { Button, cn, tintClasses } from '@goodboy/ui';
import { DockStopButton } from '../../../../shared/components/DockStopButton';
import { NAMES } from '../../../../shared/utils/names';
import type { ConversationLive, ConversationStop } from '../../../../shared/types/conversationStop';
import { TailClock } from '../../../live-state/TailClock';
import { glanceOf } from '../../../session/glance/glanceOf';
import { dockLiveSentenceOf } from './dockLiveSentenceOf';

type Props = {
  readonly live: ConversationLive;
  readonly stop: ConversationStop;
  readonly isStopArmed: boolean;
};

const RUNNING_TONE = glanceOf({ state: 'running', sentence: '' }).tone;

export const DockLiveLine = ({ live, stop, isStopArmed }: Props) => {
  const isStopIdle = stop.phase === 'idle';
  const sentence = dockLiveSentenceOf({ live, stop });
  const extras = stop.extras ?? [];
  const actions = stop.show === undefined ? extras : [...extras, stop.show];
  if (sentence === '' && actions.length === 0 && stop.isButtonInHead === true && !isStopArmed) {
    return null;
  }
  return (
    <div
      data-dock-row=""
      data-dock-live=""
      data-stop-phase={stop.phase}
      className="@container min-w-0 px-3 pb-2 text-ui"
    >
      <div className="flex min-h-7 flex-wrap items-center gap-tight">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {sentence === '' ? null : (
            <span
              aria-hidden="true"
              className={cn(
                'inline-block size-1.5 shrink-0 rounded-full',
                isStopIdle && 'motion-safe:animate-soft-pulse',
                tintClasses(RUNNING_TONE).dot,
              )}
            />
          )}
          {sentence === '' ? null : (
            <>
              <span
                role="status"
                aria-label={NAMES.running}
                className="min-w-0 truncate text-foreground"
              >
                {sentence}
              </span>
              <TailClock
                startedAt={live.startedAt}
                stepAgentId={live.stepAgentId}
                isRunning={isStopIdle}
              />
            </>
          )}
          <span className="flex-1" />
          {isStopArmed ? (
            <span
              role="status"
              className="shrink-0 whitespace-nowrap text-meta text-muted-foreground"
            >
              {NAMES.escAgainToStop}
            </span>
          ) : null}
        </div>
        {actions.length === 0 ? null : (
          <div
            data-dock-actions=""
            className={cn(
              'flex items-center gap-tight',
              actions.length > 1 && 'order-last basis-full @lg:order-none @lg:basis-auto',
            )}
          >
            {actions.map((action) => (
              <Button key={action.label} variant="quiet" size="xs" onClick={action.run}>
                {action.label}
              </Button>
            ))}
          </div>
        )}
        {stop.isButtonInHead === true ? null : <DockStopButton stop={stop} />}
      </div>
    </div>
  );
};
