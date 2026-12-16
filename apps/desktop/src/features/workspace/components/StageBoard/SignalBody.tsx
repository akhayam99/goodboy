import type { MouseEvent } from 'react';
import { CloudOff } from '@goodboy/ui/icons';
import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import { cn, ICON_SIZE, StateDot, StatusMark, Tooltip } from '@goodboy/ui';
import { PullRequestChip } from '../../../integrations/github/components/PullRequestChip';
import { attentionMarkOf } from '../../../session/attentionMarkOf';
import type { BoardSignal } from './boardSignalOf';
import { SignalWord } from './SignalWord';

type Props = {
  readonly signal: BoardSignal;
  readonly onGlyphEnter?: () => void;
  readonly onGlyphLeave?: (event: MouseEvent<HTMLElement>) => void;
};

const MAX_CHIPS = 3;

type CountParams = {
  readonly count: number;
};

const runningLabel = ({ count }: CountParams): string =>
  count === 1 ? '1 agent running' : `${count} agents running`;

const countWord = ({ count }: CountParams): string | null => (count > 1 ? String(count) : null);

export const SignalBody = ({ signal, onGlyphEnter, onGlyphLeave }: Props) => {
  switch (signal.kind) {
    case 'attention':
      return (
        <SignalWord
          label={signal.label}
          glyph={<StatusMark mark={attentionMarkOf({ reason: signal.reason })} />}
          word={signal.word}
        />
      );
    case 'running':
      return (
        <SignalWord
          label={runningLabel({ count: signal.count })}
          glyph={<StateDot state="running" label={runningLabel({ count: signal.count })} isLive />}
          word={countWord({ count: signal.count })}
        />
      );
    case 'request': {
      const shown = signal.requests.slice(0, MAX_CHIPS);
      const hidden = signal.requests.length - shown.length;
      return (
        <span data-board-signal="" className="inline-flex items-center gap-tight">
          {shown.map((request) =>
            request.state === 'none' ? null : (
              <PullRequestChip
                key={request.key ?? `${request.state}-${request.number ?? ''}`}
                state={request.state}
                variant="compact"
                number={request.number}
                iconSize={ICON_SIZE.row}
                title={request.title}
                className={cn(
                  'tabular-nums',
                  request.state === 'closed' && 'text-muted-foreground',
                )}
              />
            ),
          )}
          {hidden > 0 ? (
            <span className="text-chip tabular-nums text-muted-foreground">+{hidden}</span>
          ) : null}
        </span>
      );
    }
    case 'request-pending': {
      if (signal.fetchState === 'unknown') {
        return null;
      }
      const unreachableLabel = `Couldn't reach ${REVIEW_SOURCE_LABEL[signal.host]}, will retry`;
      return (
        <Tooltip content={unreachableLabel} side="top">
          <span
            role="img"
            aria-label={unreachableLabel}
            data-board-signal=""
            onMouseEnter={onGlyphEnter}
            onMouseLeave={onGlyphLeave}
            className="inline-flex text-faint-foreground"
          >
            <CloudOff size={ICON_SIZE.row} aria-hidden />
          </span>
        </Tooltip>
      );
    }
    case 'none':
      return null;
    default: {
      const exhaustive: never = signal;
      return exhaustive;
    }
  }
};
