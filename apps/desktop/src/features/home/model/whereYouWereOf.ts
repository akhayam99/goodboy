import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { currentStack } from '../../../store/slices/navigation/currentStack';
import { placeTitleOf } from '../../../store/slices/navigation/placeTitleOf';
import type { Place } from '../../../store/slices/navigation/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import { sessionPlace } from '../../../store/slices/navigation/place';

type Params = {
  readonly state: AppState;
};

type SessionPlace = Extract<Place, { readonly at: 'session' }>;

export type WhereYouWere = Readonly<{
  sessionId: SessionId;
  title: string;
  page: string | null;
  place: SessionPlace;
}>;

const lastPlaceOf = ({ state }: Params): SessionPlace | null => {
  const stack = currentStack(state);
  const visited = [...stack.entries.slice(0, stack.index)]
    .reverse()
    .find((entry) => entry.place.at === 'session')?.place;
  if (visited?.at === 'session') {
    return visited;
  }
  const [last] = state.sessions
    .filter((session) => session.lastOpenedAt != null)
    .sort((left, right) => (right.lastOpenedAt ?? '').localeCompare(left.lastOpenedAt ?? ''));
  if (last === undefined) {
    return null;
  }
  const place = sessionPlace({ sessionId: last.id });
  return place.at === 'session' ? place : null;
};

export const whereYouWereOf = ({ state }: Params): WhereYouWere | null => {
  const place = lastPlaceOf({ state });
  const session = place === null ? undefined : sessionById(state.sessions, place.sessionId);
  if (place === null || session === undefined) {
    return null;
  }
  const { view } = place;
  const isOverview = view.lens === null && view.agentId === null && view.target === null;
  const page = isOverview ? null : placeTitleOf({ state, place });
  return {
    sessionId: session.id,
    title: sessionTitle({ session }),
    page: page === null || page.isLoading ? null : page.title,
    place,
  };
};
