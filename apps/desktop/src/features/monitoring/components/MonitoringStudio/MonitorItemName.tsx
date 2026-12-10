import { Button, Tooltip } from '@goodboy/ui';
import { formatUptime } from '../../formatUptime';
import type { MonitorItem } from '../../monitorItem';

type Props = {
  readonly item: MonitorItem;
  readonly now: number;
  readonly isTwoLine: boolean;
  readonly toggleLabel?: string;
  readonly isOpen?: boolean;
  readonly onToggle?: () => void;
};

export const MonitorItemName = ({ item, now, isTwoLine, toggleLabel, isOpen, onToggle }: Props) => {
  const ports = item.ports.map((row) => `:${row.port}`).join(' ');
  const second = [
    ports,
    item.startedAt === null ? '' : formatUptime({ startedAt: item.startedAt, now }),
  ]
    .filter((text) => text !== '')
    .join(' · ');
  const content = (
    <span className="flex min-w-0 flex-col">
      <span className="flex min-w-0 items-baseline gap-tight">
        <Tooltip content={`${item.name} ${item.pid}`}>
          <span className="min-w-0 truncate text-ui text-foreground">{item.name}</span>
        </Tooltip>
        {isTwoLine || ports === '' ? null : (
          <span className="shrink-0 tabular-nums text-faint-foreground">{ports}</span>
        )}
      </span>
      {isTwoLine && second !== '' ? (
        <span className="min-w-0 truncate tabular-nums text-faint-foreground">{second}</span>
      ) : null}
    </span>
  );
  if (toggleLabel === undefined || onToggle === undefined) {
    return <div className="flex min-w-0">{content}</div>;
  }
  return (
    <Button
      variant="ghost"
      aria-label={toggleLabel}
      aria-expanded={isOpen === true}
      className={[
        'h-auto min-w-0 justify-start whitespace-normal rounded-none px-0 text-left font-normal',
        'hover:bg-transparent focus-visible:ring-0 motion-safe:active:scale-100',
        'after:absolute after:inset-0 after:rounded-md after:content-[""]',
        'focus-visible:after:ring-2 focus-visible:after:ring-focus-ring',
      ].join(' ')}
      onClick={onToggle}
    >
      {content}
    </Button>
  );
};
