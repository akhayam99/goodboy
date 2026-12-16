import type { AgentEvent, AgentEventPart } from '../../../../../auto/graph/agentEventTypes';
import { formatClock } from '../../../../../../shared/utils/time/formatClock';

type Props = {
  readonly events: ReadonlyArray<AgentEvent>;
  readonly ownRowKey: string | null;
};

type TextParams = {
  readonly event: AgentEvent;
  readonly ownRowKey: string | null;
};

type PartParams = {
  readonly part: AgentEventPart;
};

const partTextOf = ({ part }: PartParams): string => {
  if (part.kind === 'text') {
    return part.text;
  }
  return part.number === null ? part.noun : `${part.noun} ${part.number}`;
};

const eventTextOf = ({ event, ownRowKey }: TextParams): string => {
  const [first, ...rest] = event.parts;
  const isOwnSubject =
    ownRowKey !== null && first?.kind === 'agent' && first.rowKey === ownRowKey && rest.length > 0;
  return (isOwnSubject ? rest : event.parts).map((part) => partTextOf({ part })).join(' ');
};

export const StoryDid = ({ events, ownRowKey }: Props) => (
  <ol className="flex flex-col gap-tight">
    {events.map((event) => (
      <li
        key={event.key}
        data-story-event={event.kind}
        className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-default text-muted-foreground"
      >
        <span className="tabular-nums text-faint-foreground">
          {formatClock({ at: event.atMs })}
        </span>
        <span className="min-w-0">{eventTextOf({ event, ownRowKey })}</span>
      </li>
    ))}
  </ol>
);
