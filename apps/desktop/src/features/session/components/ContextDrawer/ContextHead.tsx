import { useId } from 'react';
import { Button, ScrollFade, SegmentedTabs, cn, tintClasses } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ContextCopyButton } from './ContextCopyButton';
import { contextLineOf } from './contextLineOf';
import type { ContextReader } from './contextReadersOf';
import { ContextUpdateMenu } from './ContextUpdateMenu';
import { useContextUpdate } from './useContextUpdate';

type Props = {
  readonly sessionId: SessionId;
  readonly readers: ReadonlyArray<ContextReader>;
  readonly reader: ContextReader;
  readonly tokens: number;
  readonly brief: string;
  readonly onRead: (key: string) => void;
};

export const ContextHead = ({ sessionId, readers, reader, tokens, brief, onRead }: Props) => {
  const lineId = useId();
  const update = useContextUpdate({ sessionId });
  const { phase, age } = update;
  const hasFailed = phase === 'failed';
  return (
    <div data-context-head="" className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-start gap-tight">
        <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-tight">
          <p
            id={lineId}
            role="status"
            className={cn(
              'min-w-0 text-meta',
              hasFailed ? tintClasses('danger').text : 'text-muted-foreground',
            )}
          >
            {contextLineOf({ reader, tokens, phase, age })}
          </p>
          {hasFailed ? (
            <Button variant="quiet" size="sm" onClick={update.update}>
              Retry
            </Button>
          ) : null}
        </div>
        <div className="relative left-2 flex shrink-0 items-center gap-1">
          <ContextCopyButton brief={brief} />
          <ContextUpdateMenu sessionId={sessionId} update={update} />
        </div>
      </div>
      <ScrollFade orientation="horizontal" className="min-w-0">
        <SegmentedTabs
          size="xs"
          ariaLabel="Read it as"
          options={readers.map(({ key, label }) => ({ value: key, label }))}
          value={reader.key}
          onChange={onRead}
        />
      </ScrollFade>
    </div>
  );
};
