import type { SpineEvent, SpineFact, SpineItem, SpineRun, SpineTopItem } from './sessionSpineTypes';
import { spineDayRulesOf } from './spine/spineDayRulesOf';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly query: string;
  readonly mountIds: ReadonlySet<string>;
  readonly focusAgentId: string | null;
  readonly now: number;
};

export type SpineView = Readonly<{
  items: ReadonlyArray<SpineItem>;
  forcedOpenIds: ReadonlyArray<string>;
}>;

type EventParams = {
  readonly event: SpineEvent;
};

type EventsParams = {
  readonly events: ReadonlyArray<SpineEvent>;
  readonly isKept: (params: EventParams) => boolean;
};

type NeedleParams = {
  readonly text: string;
  readonly needle: string;
};

type WithEventsParams = {
  readonly run: SpineRun;
  readonly events: ReadonlyArray<SpineEvent>;
};

type MountParams = {
  readonly run: SpineRun;
  readonly mountIds: ReadonlySet<string>;
};

type FocusParams = {
  readonly run: SpineRun;
  readonly focusAgentId: string;
};

type QueryParams = {
  readonly run: SpineRun;
  readonly needle: string;
};

type QueryResult = Readonly<{ run: SpineRun; isOpenForced: boolean }>;

type FactParams = {
  readonly fact: SpineFact;
  readonly query: string;
  readonly mountIds: ReadonlySet<string>;
};

const hasText = ({ text, needle }: NeedleParams): boolean => text.toLowerCase().includes(needle);

const expandedOf = ({ events, isKept }: EventsParams): ReadonlyArray<SpineEvent> =>
  events.flatMap((event): ReadonlyArray<SpineEvent> => {
    if (event.fold === null) {
      return isKept({ event }) ? [event] : [];
    }
    return event.fold.hidden.filter((hidden) => isKept({ event: hidden }));
  });

const withEvents = ({ run, events }: WithEventsParams): SpineRun => ({ ...run, events });

const byMountOf = ({ run, mountIds }: MountParams): SpineRun | null => {
  if (!run.mountIds.some((id) => mountIds.has(id))) {
    return null;
  }
  const isInMount = ({ event }: EventParams): boolean =>
    event.mountIds.some((id) => mountIds.has(id));
  const events = run.events.filter((event) =>
    event.fold === null
      ? isInMount({ event })
      : event.fold.hidden.some((hidden) => isInMount({ event: hidden })),
  );
  return withEvents({ run, events });
};

const byFocusOf = ({ run, focusAgentId }: FocusParams): SpineRun | null => {
  const events = expandedOf({
    events: run.events,
    isKept: ({ event }) => event.agentIds.includes(focusAgentId),
  });
  return events.length === 0 ? null : withEvents({ run, events });
};

const byQueryOf = ({ run, needle }: QueryParams): QueryResult | null => {
  const events = expandedOf({
    events: run.events,
    isKept: ({ event }) => hasText({ text: event.text, needle }),
  });
  if (events.length > 0) {
    return { run: withEvents({ run, events }), isOpenForced: true };
  }
  return hasText({ text: run.text, needle }) ? { run, isOpenForced: false } : null;
};

const isFactKept = ({ fact, query, mountIds }: FactParams): boolean => {
  if (mountIds.size > 0 && !fact.mountIds.some((id) => mountIds.has(id))) {
    return false;
  }
  const needle = query.trim().toLowerCase();
  return (
    needle === '' ||
    hasText({ text: fact.text, needle }) ||
    fact.details.some((detail) => hasText({ text: detail, needle }))
  );
};

export const spineViewOf = ({ items, query, mountIds, focusAgentId, now }: Params): SpineView => {
  const needle = query.trim().toLowerCase();
  const forcedOpenIds: Array<string> = [];
  const kept: Array<SpineTopItem> = [];
  for (const item of items) {
    if (item.kind === 'day') {
      continue;
    }
    if (item.kind === 'fact') {
      if (focusAgentId === null && isFactKept({ fact: item, query, mountIds })) {
        kept.push(item);
      }
      continue;
    }
    let run: SpineRun | null = item;
    if (mountIds.size > 0) {
      run = byMountOf({ run, mountIds });
    }
    if (run !== null && needle !== '') {
      const result = byQueryOf({ run, needle });
      run = result === null ? null : result.run;
      if (result?.isOpenForced === true) {
        forcedOpenIds.push(item.id);
      }
    }
    if (run !== null && focusAgentId !== null) {
      run = byFocusOf({ run, focusAgentId });
      if (run !== null) {
        forcedOpenIds.push(item.id);
      }
    }
    if (run !== null) {
      kept.push(run);
    }
  }
  if (focusAgentId !== null) {
    return { items: kept, forcedOpenIds };
  }
  return { items: spineDayRulesOf({ items: kept, now }), forcedOpenIds };
};
