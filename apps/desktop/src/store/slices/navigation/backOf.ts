import type { SessionId } from '@goodboy/types';
import { selectStageSessionIds } from '../../../shared/navigation/selectStageSessionIds';
import type { AppState } from '../../types';
import { currentStack } from './currentStack';
import { isPageGone } from './isPageGone';
import { isTabView } from './isTabView';
import { pageKeyOf } from './pageKeyOf';
import { pageWordOf } from './pageWordOf';
import { parentPlace } from './parentPlace';
import { sessionLocationOf } from './sessionLocationOf';
import type { Place } from './types';

type SessionPlace = Extract<Place, { readonly at: 'session' }>;

export type BackTarget = {
  readonly place: SessionPlace;
  readonly word: string | null;
  readonly index: number;
  readonly isVisited: boolean;
};

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

type LiveParams = {
  readonly state: AppState;
  readonly live: SessionPlace;
};

type Walk = {
  readonly index: number;
  readonly place: SessionPlace | null;
};

const walkBack = ({ state, live }: LiveParams): Walk => {
  const { sessionId } = live;
  const stack = currentStack(state);
  const beside = selectStageSessionIds({ state });
  const liveKey = pageKeyOf({ place: live });
  const top = stack.entries[stack.index]?.place;
  const isOnTop = top?.at === 'session' && top.sessionId === sessionId;
  const start = isOnTop ? stack.index - 1 : stack.index;
  for (let index = start; index >= 0; index -= 1) {
    const entry = stack.entries[index];
    if (entry === undefined || entry.place.at !== 'session' || entry.studio !== null) {
      return { index: index + 1, place: null };
    }
    const { place } = entry;
    const isOther = place.sessionId !== sessionId;
    if (isOther && !beside.includes(place.sessionId)) {
      return { index: index + 1, place: null };
    }
    if (!isOther && pageKeyOf({ place }) !== liveKey && !isPageGone({ state, place })) {
      return { index, place };
    }
  }
  return { index: 0, place: null };
};

const parentPageOf = ({ state, live }: LiveParams): SessionPlace | null => {
  const parent = parentPlace({ state, place: live });
  return parent?.at === 'session' ? parent : null;
};

export const backOf = ({ state, sessionId }: Params): BackTarget | null => {
  const { place: live } = sessionLocationOf({ state, sessionId });
  if (live.at !== 'session' || isTabView({ view: live.view })) {
    return null;
  }
  const { index, place: visited } = walkBack({ state, live });
  const place = visited ?? parentPageOf({ state, live });
  if (place === null) {
    return null;
  }
  const isRead =
    visited !== null ||
    live.view.agentId === null ||
    state.sessionPhaseRuns[sessionId] !== undefined;
  return {
    place,
    word: isRead ? pageWordOf({ state, place }) : null,
    index,
    isVisited: visited !== null,
  };
};
