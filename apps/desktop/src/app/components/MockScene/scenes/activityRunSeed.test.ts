import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../../store';
import { buildTimelineGroups } from '../../../../features/session/timeline/buildTimelineGroups';
import { entriesOfView } from '../../../../features/session/timeline/activityView';
import { spineOfFixture } from '../../../../features/session/timeline/spineFixtures';
import { SESSION_ID, seedActivityRunScene } from './activityRunSeed';

vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 23, 12, 0, 0));
});

const spineOfScene = () => {
  seedActivityRunScene();
  const state = useAppStore.getState();
  const agents = state.sessionPhaseRuns[SESSION_ID] ?? [];
  const events = state.sessionEvents[SESSION_ID] ?? [];
  const model = buildTimelineGroups({
    sessionId: SESSION_ID,
    agents,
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
  return spineOfFixture({ entries, agents, now: Date.now() });
};

describe('activity run scene', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 23, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads up with the newest row first and clocks never rising', () => {
    const times = spineOfScene().flatMap((item) => (item.kind === 'day' ? [] : [item.atMs]));

    expect(times.length).toBeGreaterThan(2);
    expect(times).toEqual([...times].sort((first, second) => second - first));
  });

  it('draws every run head with a state word and no raw id', () => {
    const runs = spineOfScene().flatMap((item) => (item.kind === 'run' ? [item] : []));

    expect(runs.length).toBeGreaterThan(0);
    expect(runs.every((run) => run.stateWord.length > 0 && !run.title.includes('agent:'))).toBe(
      true,
    );
  });
});
