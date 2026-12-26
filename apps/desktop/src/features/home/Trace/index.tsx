import { useState } from 'react';
import { Button, tintClasses } from '@goodboy/ui';
import type { Since } from '../model/sinceOf';
import type { TraceRow } from '../model/traceOf';
import { traceSummaryOf } from '../model/traceSummaryOf';
import { TraceRowView } from './TraceRowView';

type Props = {
  readonly rows: ReadonlyArray<TraceRow>;
  readonly since: Since;
  readonly isFailed: boolean;
  readonly onRetry: () => void;
  readonly now: number;
};

const TRACE_LIMIT = 6;

export const Trace = ({ rows, since, isFailed, onRetry, now }: Props) => {
  const [isAll, setIsAll] = useState(false);
  if (rows.length === 0 && !isFailed) {
    return null;
  }
  const shown = isAll ? rows : rows.slice(0, TRACE_LIMIT);
  const hidden = rows.length - shown.length;
  return (
    <section
      aria-label={`What happened ${since.words}`}
      data-home-trace=""
      className="flex min-w-0 flex-col gap-1"
    >
      <h2 className="flex h-7 min-w-0 items-center gap-tight text-ui text-strong">
        <span className="min-w-0 truncate">
          {traceSummaryOf({ rows }).map(({ text, tone }, index) => (
            <span key={text}>
              {index === 0 ? null : ', '}
              <span className={tone === null ? undefined : tintClasses(tone).text}>{text}</span>
            </span>
          ))}
        </span>
        {rows.length === 0 ? null : (
          <span className="shrink-0 text-meta text-faint-foreground">{since.words}</span>
        )}
      </h2>
      {isFailed ? (
        <span className="flex min-w-0 items-center gap-tight text-ui text-muted-foreground">
          {"What happened can't be read."}
          <Button size="sm" variant="quiet" onClick={onRetry}>
            Retry
          </Button>
        </span>
      ) : null}
      <ul className="grid min-w-0 gap-x-section @3xl:grid-cols-2">
        {shown.map((row) => (
          <TraceRowView key={row.id} row={row} now={now} />
        ))}
      </ul>
      {hidden > 0 ? (
        <span className="flex">
          <Button size="sm" variant="quiet" isFlush onClick={() => setIsAll(true)}>
            {`${hidden} more`}
          </Button>
        </span>
      ) : null}
    </section>
  );
};
