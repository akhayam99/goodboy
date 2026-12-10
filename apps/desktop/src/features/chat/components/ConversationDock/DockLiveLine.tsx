import { Button, OverflowMenu, cn, tintClasses, type MenuEntry } from '@goodboy/ui';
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
  const [first, second, third] = actions;
  const firstEntry: MenuEntry | null =
    first === undefined
      ? null
      : { kind: 'item', key: first.label, label: first.label, onSelect: first.run };
  const secondEntry: MenuEntry | null =
    second === undefined
      ? null
      : { kind: 'item', key: second.label, label: second.label, onSelect: second.run };
  const thirdEntry: MenuEntry | null =
    third === undefined
      ? null
      : { kind: 'item', key: third.label, label: third.label, onSelect: third.run };
  const candidates: ReadonlyArray<MenuEntry | null> = [firstEntry, secondEntry, thirdEntry];
  const menuEntries = candidates.filter((entry): entry is MenuEntry => entry !== null);
  return (
    <div
      data-dock-row=""
      data-dock-live=""
      data-stop-phase={stop.phase}
      className="@container flex min-h-7 min-w-0 items-center gap-2 px-3 pb-2 text-ui"
    >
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
      <span role="status" aria-label={NAMES.running} className="min-w-0 truncate text-foreground">
        {sentence}
      </span>
      <TailClock startedAt={live.startedAt} stepAgentId={live.stepAgentId} isRunning={isStopIdle} />
      <span className="flex-1" />
      {isStopArmed ? (
        <span role="status" className="shrink-0 whitespace-nowrap text-meta text-muted-foreground">
          {NAMES.escAgainToStop}
        </span>
      ) : null}
      {actions.length < 2 ? (
        actions.map((action) => (
          <Button key={action.label} variant="quiet" size="xs" onClick={action.run}>
            {action.label}
          </Button>
        ))
      ) : (
        <>
          <span data-dock-actions="" className="hidden shrink-0 items-center gap-tight @lg:flex">
            {actions.map((action) => (
              <Button key={action.label} variant="quiet" size="xs" onClick={action.run}>
                {action.label}
              </Button>
            ))}
          </span>
          <span data-dock-overflow="" className="flex shrink-0 @lg:hidden">
            <OverflowMenu entries={menuEntries} label="More actions" />
          </span>
        </>
      )}
      {stop.isButtonInHead === true ? null : <DockStopButton stop={stop} />}
    </div>
  );
};
