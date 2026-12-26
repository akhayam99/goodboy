import type { ReactNode } from 'react';
import { TruncatedText, cn } from '@goodboy/ui';

type Props = {
  readonly name: string;
  readonly number?: string | null;
  readonly task: string;
  readonly model?: ReactNode;
  readonly time: ReactNode;
  readonly isWaiting?: boolean;
  readonly isTaskFocusable?: boolean;
};

export const AgentRowHead = ({
  name,
  number = null,
  task,
  model = null,
  time,
  isWaiting = false,
  isTaskFocusable = true,
}: Props) => (
  <span
    className={cn(
      'flex min-h-7 min-w-0 items-center gap-x-tight text-ui',
      '@max-[480px]/agents:flex-wrap @max-[480px]/agents:pt-1',
      isWaiting ? 'text-faint-foreground' : 'text-foreground',
    )}
  >
    <span
      className={cn(
        'shrink-0 @max-[480px]/agents:flex-1',
        isWaiting ? 'font-normal' : 'text-strong',
      )}
    >
      {name}
      {number === null ? null : (
        <span className="font-normal text-faint-foreground">{` ${number}`}</span>
      )}
    </span>
    {task === '' ? (
      <span className="flex-1 @max-[480px]/agents:hidden" />
    ) : (
      <TruncatedText
        isFocusable={isTaskFocusable}
        tooltip={task}
        data-agent-task=""
        className={cn(
          'min-w-0 flex-1 truncate',
          '@max-[480px]/agents:order-last @max-[480px]/agents:line-clamp-2 @max-[480px]/agents:basis-full @max-[480px]/agents:whitespace-normal',
        )}
      >
        {task}
      </TruncatedText>
    )}
    {model}
    <span
      data-agent-time=""
      className={cn(
        'shrink-0 text-right text-meta tabular-nums text-faint-foreground',
        isWaiting ? '' : 'min-w-14 @max-[480px]/agents:min-w-0',
      )}
    >
      {time}
    </span>
  </span>
);
