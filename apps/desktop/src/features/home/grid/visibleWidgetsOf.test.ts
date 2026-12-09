// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { ALL_HOME_WIDGETS } from './homeWidgets';
import type { HomeFacts } from '../hooks/useHomeFacts';
import { visibleWidgetsOf } from './visibleWidgetsOf';

type PatchParams = {
  readonly patch?: Partial<HomeFacts>;
};

const facts = ({ patch = {} }: PatchParams): HomeFacts => ({
  isLoading: false,
  workspaceId: brandId<WorkspaceId>({ value: 'ws-harborline' }),
  hasSessions: false,
  needsYou: [],
  running: [],
  counts: { needsYou: 0, open: 0, running: 0, review: 0 },
  toFinish: 0,
  ...patch,
});

describe('visibleWidgetsOf', () => {
  it('draws a skeleton for each default card while loading, never a zero', () => {
    expect(visibleWidgetsOf({ facts: facts({ patch: { isLoading: true } }) })).toEqual([
      'needsYou',
      'nextUp',
      'tasksInbox',
      'transcriptsToFinish',
      'spaceUsed',
      'branchesToClean',
    ]);
  });

  it('leaves out Needs you with nothing to answer and keeps the five that read their own data', () => {
    expect(visibleWidgetsOf({ facts: facts({}) })).toEqual([
      'nextUp',
      'tasksInbox',
      'transcriptsToFinish',
      'spaceUsed',
      'branchesToClean',
    ]);
  });

  it('brings Needs you back in its place when a session waits for an answer', () => {
    expect(
      visibleWidgetsOf({
        facts: facts({
          patch: { toFinish: 3, counts: { needsYou: 1, open: 1, running: 1, review: 0 } },
        }),
      })[0],
    ).toBe('needsYou');
  });

  it('shows the opt in cards only when they have something to say', () => {
    const everything = visibleWidgetsOf({
      facts: facts({
        patch: { toFinish: 3, counts: { needsYou: 0, open: 1, running: 2, review: 0 } },
      }),
      layout: ALL_HOME_WIDGETS,
      mergedCount: 2,
      longRunningCount: 1,
    });
    const quiet = visibleWidgetsOf({ facts: facts({}), layout: ALL_HOME_WIDGETS });

    expect(everything).toContain('mergedThisWeek');
    expect(everything).toContain('longRunning');
    expect(everything).toContain('sessionsToFinish');
    expect(quiet).not.toContain('mergedThisWeek');
    expect(quiet).not.toContain('longRunning');
    expect(quiet).not.toContain('sessionsToFinish');
    expect(quiet).toContain('providerLimits');
    expect(quiet).toContain('spend');
  });
});
