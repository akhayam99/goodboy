vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import type { VoiceFocusRef } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { sessionPullRequestsOf } from '../../../features/commands/resolve/sessionPullRequestsOf';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { understandUtterance } from './understandUtterance';
import type { UtteranceRoute } from './utteranceRoute';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState({ ...fx.state, currentSessionId: fx.s1.id });
});

type HearParams = {
  readonly text: string;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
};

const portsOf = (): VoicePorts => ({
  ...voiceTestKit({ store, extra: commandMap }).ports,
  commands: commandMap,
  resolveArgs: resolveSpokenArgs,
  understand: async () => null,
});

const coordinate = vi.fn(async (): Promise<UtteranceRoute> => ({ kind: 'notUnderstood' }));

const hear = ({ text, focus }: HearParams): Promise<UtteranceRoute> =>
  understandUtterance({ text, language: 'it', ports: portsOf(), focus, coordinate });

const pullRequestRef = (): VoiceFocusRef => {
  const pr = sessionPullRequestsOf({ state: store.getState(), sessionId: fx.s2.id })[0];
  return {
    kind: 'pullRequest',
    id: `${pr?.repo ?? ''}#${pr?.number ?? 0}`,
    label: 'webhook retry',
  };
};

const sessionRef = (): VoiceFocusRef => ({ kind: 'session', id: fx.s2.id, label: 'webhook retry' });

describe('a phrase that points back at the conversation', () => {
  it('merges the pull request the last answer was about, without the model', async () => {
    coordinate.mockClear();

    const route = await hear({ text: 'mergiala', focus: [pullRequestRef(), sessionRef()] });

    expect(coordinate).not.toHaveBeenCalled();
    expect(route).toEqual({
      kind: 'steps',
      steps: [{ commandId: 'pullRequest.merge', args: { pullRequest: { spoken: 'it' } } }],
    });
  });

  it('opens what the conversation named last when two kinds fit "aprila"', async () => {
    const onPullRequest = await hear({ text: 'aprila', focus: [pullRequestRef(), sessionRef()] });
    const onSession = await hear({ text: 'aprila', focus: [sessionRef(), pullRequestRef()] });

    expect(onPullRequest.kind === 'steps' && onPullRequest.steps[0]?.commandId).toBe(
      'pullRequest.openOnGithub',
    );
    expect(onSession.kind === 'steps' && onSession.steps[0]?.commandId).toBe('session.open');
  });

  it('leaves "aprila" to the model when nothing was said before and two kinds fit', async () => {
    coordinate.mockClear();

    await hear({ text: 'aprila', focus: [] });

    expect(coordinate).toHaveBeenCalledTimes(1);
  });

  it('never puts a declared phrase that names a missing session on the screen session', async () => {
    coordinate.mockClear();

    const route = await hear({ text: 'elimina la sessione pinguini', focus: [] });

    expect(route.kind).toBe('notUnderstood');
    expect(coordinate).toHaveBeenCalledTimes(1);
  });
});
