// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { brandId, type ProviderRunId } from '@goodboy/types';
import { describe, expect, it, vi } from 'vitest';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_PLANNER_ID } from '../../scenes/story/storyWorld';
import { WAIT_CAP_MS } from './capCues';
import type { DemoCue } from './directorTypes';
import { resolveFixCues } from './resolveFixCues';
import { storyAnswerCues } from './storyAnswerCues';
import { storyChangePlanCues } from './storyChangePlanCues';
import { storyDraftCues } from './storyDraftCues';
import { storyStartCues } from './storyStartCues';
import { storyWorkCues } from './storyWorkCues';
import { TEXT_SENTENCE_MS } from './textCuesEndMs';

const MAX_SCRIPT_MS = 6500;

const FLOWS: ReadonlyArray<readonly [string, () => ReadonlyArray<DemoCue>]> = [
  ['the start', storyStartCues],
  ['the answer', () => storyAnswerCues({ provider: 'anthropic' })],
  ['the change written for you', storyDraftCues],
  ['the change to the plan', () => storyChangePlanCues({ provider: 'anthropic' })],
  ['the work', () => storyWorkCues({ first: 'anthropic', next: 'codex' })],
];

describe('the agent scripts a visitor waits on', () => {
  it('streams a sentence every 600 ms', () => {
    expect(TEXT_SENTENCE_MS).toBe(600);
  });

  it.each(FLOWS)('plays %s under the cap without being squeezed', (_name, cuesOf) => {
    const times = cuesOf().map((cue) => cue.atMs);

    expect(Math.max(...times)).toBeLessThanOrEqual(WAIT_CAP_MS);
  });

  it('fixes the review comment within 6.5 s', () => {
    const cues = resolveFixCues({
      sessionId: STORY_SESSION_ID,
      agentId: STORY_PLANNER_ID,
      runId: brandId<ProviderRunId>({ value: 'demo-clock-fix' }),
      attemptId: 'demo-clock-attempt',
      threadIds: [],
    });
    expect(Math.max(...cues.map((cue) => cue.atMs))).toBeLessThanOrEqual(MAX_SCRIPT_MS);
  });
});
