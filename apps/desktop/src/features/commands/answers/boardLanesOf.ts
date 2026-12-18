import type { Session, SessionStageInfo } from '@goodboy/types';
import { boardByStageOf } from '../../../store/slices/session-view/boardByStageOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { DEFAULT_PREFS } from '../../../store/slices/session-view/types';
import type { AppStore } from '../../../store/store';
import { openSessionsOf } from './openSessionsOf';

type Params = {
  readonly state: AppStore;
};

export type BoardLanes = {
  readonly sessions: ReadonlyArray<Session>;
  readonly infos: Readonly<Record<string, SessionStageInfo>>;
  readonly byStage: ReadonlyMap<string, ReadonlyArray<Session>>;
  readonly lanes: ReadonlyMap<string, ReadonlyArray<Session>>;
};

export const boardLanesOf = ({ state }: Params): BoardLanes => {
  const sessions = openSessionsOf({ state });
  const infos = stageInfosOf({ state, sessions });
  const byStage = new Map<string, Array<Session>>();
  for (const session of sessions) {
    const stage = infos[session.id]?.stage ?? 'building';
    byStage.set(stage, [...(byStage.get(stage) ?? []), session]);
  }
  const lanes = boardByStageOf({
    groups: [...byStage.entries()].map(([key, list]) => ({ key, sessions: list })),
    infos,
    prefs: { ...DEFAULT_PREFS, sort: 'needsYou' },
  });
  return { sessions, infos, byStage, lanes };
};
