import { Fragment, useId, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronRight } from '@goodboy/ui/icons';
import { Button, EmptyLine, ICON_SIZE, Notice, Reveal, FOCUS_RING, cn } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import {
  useAppStore,
  useContextUpdatedAt,
  useSummarizerPending,
  useSummarizerRound,
  useSummarizerStatus,
} from '../../../../store';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { useNow } from '../../../../shared/hooks/useNow';
import { openModelsSettings } from '../../../settings/openModelsSettings';
import { ContextUpdateGlyph } from './ContextUpdateGlyph';
import {
  contextUpdateHint,
  contextUpdatePhase,
  roundChanges,
  roundModel,
  roundTrigger,
  roundUsage,
  type ContextUpdatePhase,
} from './contextUpdateCopy';

type Props = {
  readonly sessionId: SessionId;
  readonly action?: ReactNode;
};

const BUTTON_LABEL: Readonly<Record<ContextUpdatePhase, string>> = {
  idle: 'Update now',
  queued: 'Queued',
  running: 'Updating…',
  done: 'Updated',
  failed: 'Retry',
};

const TERM = 'text-meta text-faint-foreground';
const VALUE = 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-meta text-foreground';

export const ContextUpdates = ({ sessionId, action }: Props) => {
  const panelId = useId();
  const now = useNow(30_000);
  const { status, lastAttempt, error } = useSummarizerStatus(sessionId);
  const lastUpdate = useContextUpdatedAt({ sessionId });
  const round = useSummarizerRound(sessionId);
  const pending = useSummarizerPending(sessionId);
  const requestContextUpdate = useAppStore((state) => state.requestContextUpdate);
  const retrySummarizer = useAppStore((state) => state.retrySummarizer);
  const openContextDrawer = useAppStore((state) => state.openContextDrawer);
  const [isOpen, setIsOpen] = useState(false);
  const [requestedAt, setRequestedAt] = useState<string | null>(null);
  const phase = contextUpdatePhase({ status, pending, round, requestedAt });
  const age = lastUpdate === null ? null : formatAge({ from: lastUpdate, now });
  const hasContext = lastUpdate !== null;
  const headline = {
    idle: age === null ? 'Not updated yet' : `Updated ${age}`,
    queued: 'Queued',
    running: 'Updating…',
    done: 'Updated just now',
    failed: "Couldn't update",
  }[phase];
  const hint = contextUpdateHint({ phase, pendingTurns: pending.turns, hasContext });
  const changes = round === null ? [] : roundChanges({ round });

  const onUpdate = () => {
    setRequestedAt(new Date().toISOString());
    if (phase === 'failed' && lastAttempt !== null) {
      retrySummarizer(sessionId);
      return;
    }
    requestContextUpdate(sessionId);
  };

  return (
    <div data-context-status="" className="flex min-w-0 flex-col gap-2">
      <div data-context-head="" className="flex h-8 min-w-0 items-center justify-between gap-2">
        <div data-context-head-title="" className="flex min-w-0 items-center">
          <Button
            variant="quiet"
            size="sm"
            aria-label={`Context updates: ${headline}`}
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen(!isOpen)}
            className="min-w-0 gap-1 px-0 font-normal hover:bg-transparent"
          >
            <ContextUpdateGlyph phase={phase} placement="status" />
            <span className="truncate">{headline}</span>
            <ChevronRight
              size={ICON_SIZE.row}
              aria-hidden
              className={cn(
                'shrink-0 text-faint-foreground motion-safe:transition-transform',
                isOpen && 'rotate-90',
              )}
            />
          </Button>
        </div>
        {action == null ? null : (
          <div data-context-head-actions="" className="flex shrink-0 items-center gap-1">
            {action}
          </div>
        )}
      </div>
      <Reveal open={isOpen} id={panelId}>
        <div className="flex flex-col gap-tight rounded-lg bg-fill p-default">
          {phase === 'failed' ? (
            <Notice
              tone="danger"
              placement="inline"
              title="Couldn't update"
              body={age === null ? null : `Agents keep working with the context from ${age}.`}
              detail={error}
            />
          ) : null}
          <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-default gap-y-2">
            <dt className={TERM}>Last update</dt>
            <dd aria-label="Last update" className={VALUE}>
              <span>{age ?? 'Not yet'}</span>
              {round === null ? null : (
                <span className="text-muted-foreground">{`· ${roundTrigger({ round })}`}</span>
              )}
            </dd>
            <dt className={TERM}>Model</dt>
            <dd aria-label="Model" className={VALUE}>
              <span>{round === null ? 'Set in Models' : roundModel({ round })}</span>
              <button
                type="button"
                onClick={() => openModelsSettings({ section: 'summarizer' })}
                className="inline-flex items-center gap-0.5 text-meta text-muted-foreground hover:text-foreground"
              >
                Change model
                <ArrowUpRight size={ICON_SIZE.row} aria-hidden />
              </button>
            </dd>
            {round === null ? null : (
              <>
                <dt className={TERM}>Used</dt>
                <dd aria-label="Used" className={VALUE}>
                  {roundUsage({ round })}
                </dd>
                <dt className={TERM}>Changed</dt>
                <dd aria-label="Changed" className={VALUE}>
                  {changes.length === 0 ? (
                    <EmptyLine className="text-muted-foreground">Nothing changed</EmptyLine>
                  ) : (
                    <span className="min-w-0">
                      {changes.map((change, index) => (
                        <Fragment key={change.label}>
                          {index > 0 ? ', ' : null}
                          <button
                            type="button"
                            onClick={() =>
                              openContextDrawer({ sessionId, section: change.section })
                            }
                            className={cn(
                              'rounded-sm text-meta text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground',
                              FOCUS_RING,
                            )}
                          >
                            {change.label}
                          </button>
                        </Fragment>
                      ))}
                    </span>
                  )}
                </dd>
              </>
            )}
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={
                phase === 'queued' ||
                phase === 'running' ||
                phase === 'done' ||
                (phase === 'idle' && !hasContext)
              }
              onClick={onUpdate}
            >
              <ContextUpdateGlyph phase={phase} placement="button" />
              {BUTTON_LABEL[phase]}
            </Button>
            {hint === '' ? null : <span className="text-meta text-muted-foreground">{hint}</span>}
          </div>
        </div>
      </Reveal>
    </div>
  );
};
