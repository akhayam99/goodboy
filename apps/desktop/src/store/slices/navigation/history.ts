import type { SessionId } from '@goodboy/types';
import { projectIdOfSection } from '../../../features/workspace/projectSection';
import { locationKey } from './locationKey';
import { studioKey } from './studio';
import { HISTORY_LIMIT, type Location, type NavigationStack } from './types';

type SyncParams = {
  readonly stack: NavigationStack | undefined;
  readonly live: Location;
};

const isSamePlace = (left: Location, right: Location): boolean =>
  locationKey({ place: left.place }) === locationKey({ place: right.place });

type EntryStudioParams = {
  readonly location: Location;
};

const entryStudioOf = ({ location }: EntryStudioParams): string | null => {
  const studio = location.studio;
  if (studio === null) {
    return null;
  }
  if (studio.kind === 'calendarMeeting') {
    return studioKey({ studio });
  }
  if (studio.kind === 'workspace' && projectIdOfSection({ section: studio.section }) !== null) {
    return studioKey({ studio });
  }
  return studio.kind;
};

const isSameEntry = (left: Location, right: Location): boolean =>
  isSamePlace(left, right) &&
  entryStudioOf({ location: left }) === entryStudioOf({ location: right });

export const syncTop = ({ stack, live }: SyncParams): NavigationStack => {
  const top = stack?.entries[stack.index];
  if (stack === undefined || top === undefined) {
    return { entries: [live], index: 0 };
  }
  const synced: Location = isSameEntry(top, live)
    ? { ...live, focus: { ...top.focus, drawer: live.focus.drawer } }
    : live;
  return {
    entries: stack.entries.map((entry, index) => (index === stack.index ? synced : entry)),
    index: stack.index,
  };
};

type PushParams = {
  readonly stack: NavigationStack;
  readonly next: Location;
};

export const pushEntry = ({ stack, next }: PushParams): NavigationStack => {
  const top = stack.entries[stack.index];
  if (top !== undefined && isSameEntry(top, next)) {
    return replaceTop({ stack, next });
  }
  const entries = [...stack.entries.slice(0, stack.index + 1), next];
  const overflow = Math.max(entries.length - HISTORY_LIMIT, 0);
  const trimmed = entries.slice(overflow);
  return { entries: trimmed, index: trimmed.length - 1 };
};

export const replaceTop = ({ stack, next }: PushParams): NavigationStack => ({
  entries: stack.entries.map((entry, index) => (index === stack.index ? next : entry)),
  index: stack.index,
});

type InsertParams = PushParams & {
  readonly at: number;
};

type Inserted = {
  readonly stack: NavigationStack;
  readonly at: number;
};

export const insertBelow = ({ stack, next, at }: InsertParams): Inserted => {
  const entries = [...stack.entries.slice(0, at), next, ...stack.entries.slice(at)];
  const index = stack.index + 1;
  if (entries.length <= HISTORY_LIMIT) {
    return { stack: { entries, index }, at };
  }
  if (at === 0) {
    const kept = entries.slice(0, HISTORY_LIMIT);
    return { stack: { entries: kept, index: Math.min(index, kept.length - 1) }, at };
  }
  return { stack: { entries: entries.slice(1), index: index - 1 }, at: at - 1 };
};

type DropParams = {
  readonly stack: NavigationStack;
  readonly sessionId: SessionId;
};

type EntryParams = {
  readonly entry: Location;
  readonly sessionId: SessionId;
};

const withoutSessionDrawer = ({ entry, sessionId }: EntryParams): Location =>
  entry.focus.drawer?.sessionId === sessionId
    ? { ...entry, focus: { ...entry.focus, drawer: null } }
    : entry;

export const dropSession = ({ stack, sessionId }: DropParams): NavigationStack => {
  const kept: Array<Location> = [];
  let index = -1;
  stack.entries.forEach((original, position) => {
    const isGone = original.place.at === 'session' && original.place.sessionId === sessionId;
    const entry = withoutSessionDrawer({ entry: original, sessionId });
    const previous = kept[kept.length - 1];
    const isDuplicate = previous !== undefined && isSameEntry(previous, entry);
    if (!isGone && !isDuplicate) {
      kept.push(entry);
    }
    if (position <= stack.index) {
      index = kept.length - 1;
    }
  });
  return { entries: kept, index: Math.max(index, 0) };
};
