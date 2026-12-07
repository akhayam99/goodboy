import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../../store';
import { buildTimelineGroups } from '../../../../features/session/timeline/buildTimelineGroups';
import {
  buildTimelineStream,
  type TimelineStreamItem,
} from '../../../../features/session/timeline/buildTimelineStream';
import { entriesOfView } from '../../../../features/session/timeline/activityView';
import { dayLabel } from '../../../../features/session/timeline/dayLabel';
import { SESSION_ID, seedActivityRunScene } from './activityRunSeed';

vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 23, 12, 0, 0));
});

const streamOfScene = ({ expandAll }: { readonly expandAll: boolean }) => {
  seedActivityRunScene();
  const state = useAppStore.getState();
  const events = state.sessionEvents[SESSION_ID] ?? [];
  const model = buildTimelineGroups({
    sessionId: SESSION_ID,
    agents: state.sessionPhaseRuns[SESSION_ID] ?? [],
    plans: state.sessionPlans[SESSION_ID] ?? [],
    artifacts: state.sessionArtifacts[SESSION_ID] ?? [],
    externalTasks: [],
    questions: [
      ...(state.sessionOpenQuestions[SESSION_ID] ?? []),
      ...(state.sessionAnsweredQuestions[SESSION_ID] ?? []),
    ],
    worktrees: [],
    events,
    learnings: state.sessionContextItems[SESSION_ID] ?? [],
    agentKindOverride: {},
  });
  const entries = entriesOfView({ entries: model.entries, events, view: 'activity' });
  const folded = buildTimelineStream({
    entries,
    unreadAgentIds: new Set(),
    dayLabelFor: ({ at }) => dayLabel({ at }),
    showQuestions: false,
    foldsFinished: true,
  });
  const expandedIds = new Set(
    folded.items.flatMap((item) => (item.kind === 'count' ? [item.expandId] : [])),
  );
  return expandAll
    ? buildTimelineStream({
        entries,
        unreadAgentIds: new Set(),
        dayLabelFor: ({ at }) => dayLabel({ at }),
        showQuestions: false,
        foldsFinished: true,
        expandedGroupIds: expandedIds,
      })
    : folded;
};

const clocksOf = (items: ReadonlyArray<TimelineStreamItem>): ReadonlyArray<string> =>
  items.flatMap((item) => (item.kind === 'row' && item.at != null ? [item.at] : []));

describe('activity run scene', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 23, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads up with every count row opened, clocks never rising and children above parents', () => {
    const { items, groups } = streamOfScene({ expandAll: true });
    const clocks = clocksOf(items);

    expect(items.filter((item) => item.kind === 'count').length).toBeGreaterThan(2);
    expect(clocks).toEqual([...clocks].sort((first, second) => second.localeCompare(first)));
    for (const group of groups) {
      const originIndex = items.findIndex((item) => item.id === group.originRowId);
      const members = items.flatMap((item, index) => (item.groupId === group.id ? [index] : []));

      expect(members.every((index) => index < originIndex)).toBe(true);
    }
  });
});
