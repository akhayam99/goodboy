import type { Session } from '@goodboy/types';
import { SESSION_STAGE_META } from '../../session/session-stage';
import { attentionCountOf } from '../../../store/slices/session-view/attentionCountOf';
import { boardByStageOf } from '../../../store/slices/session-view/boardByStageOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { DEFAULT_PREFS } from '../../../store/slices/session-view/types';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { formatAge } from '../../../shared/utils/time/formatAge';
import type { Answer, AnswerFact } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';
import { trackerRefreshOf } from './trackerRefreshOf';
import { trackerTasksOf, type DatedItem } from './trackerTasksOf';
import { unreadTrackerFactsOf } from './unreadTrackerFactsOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

type LaneCount = {
  readonly label: string;
  readonly count: number;
};

const LANES = ['running', 'review', 'building'] as const;

export const myTasksAnswerOf = ({ state, now }: Params): Answer => {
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
  const needsYou = attentionCountOf({
    items: (byStage.get('attention') ?? []).flatMap((session) => {
      const info = infos[session.id];
      return info === undefined ? [] : [{ id: session.id, info }];
    }),
  }).countedIds.length;
  const laneCounts: ReadonlyArray<LaneCount> = [
    { label: sentenceCase({ text: SESSION_STAGE_META.attention.label }), count: needsYou },
    ...LANES.map((lane) => ({
      label: sentenceCase({ text: SESSION_STAGE_META[lane].label }),
      count: lanes.get(lane)?.length ?? 0,
    })),
  ];
  const counts: ReadonlyArray<AnswerFact> = laneCounts
    .filter((lane) => lane.count > 0)
    .map((lane) => ({ label: lane.label, value: String(lane.count) }));
  const open = sessions.filter((session) => infos[session.id]?.stage !== 'done');
  const workspaceId = state.currentWorkspaceId;
  const newTasks = workspaceId === null ? 0 : (state.taskNewRows[workspaceId]?.length ?? 0);
  const recent = [...open].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const tracker = trackerTasksOf({
    state,
    boardSessionIds: new Set(open.map((session) => session.id)),
    now,
  });
  const boardItems: ReadonlyArray<DatedItem> = recent.map((session) => ({
    item: {
      key: session.id,
      label: session.goal,
      detail: formatAge({ from: session.updatedAt, now }),
      target: { kind: 'session', sessionId: session.id },
    },
    activityAt: Date.parse(session.updatedAt),
  }));
  const unread = unreadTrackerFactsOf({ state });
  if (tracker.asOf === null) {
    return answerOf({
      headline:
        open.length === 0
          ? 'Nothing open on the board'
          : `${countNoun({ count: open.length, one: 'open session' })} on the board`,
      now,
      facts: [
        ...unread,
        ...counts,
        ...(newTasks === 0 ? [] : [{ label: 'New in Tasks', value: String(newTasks) }]),
      ],
      target: { kind: 'place', place: 'board' },
      items: boardItems.map(({ item }) => item),
      refresh: trackerRefreshOf({ state }),
    });
  }
  const total = open.length + tracker.count;
  return answerOf({
    headline:
      total === 0 ? 'Nothing open for you' : `${countNoun({ count: total, one: 'open task' })}`,
    now,
    facts: [{ label: 'Board', value: String(open.length) }, ...tracker.facts, ...unread],
    target: { kind: 'place', place: tracker.count > 0 ? 'inbox' : 'board' },
    items: [...boardItems, ...tracker.items]
      .sort((a, b) => b.activityAt - a.activityAt)
      .map(({ item }) => item),
    asOf: tracker.asOf,
    refresh: trackerRefreshOf({ state }),
  });
};
