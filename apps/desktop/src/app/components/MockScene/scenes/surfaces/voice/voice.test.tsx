// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { NAMES } from '../../../../../../shared/utils/names';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { VOICE_SCENES } from './voice';

const WAIT = { timeout: 8_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

type SceneId = keyof typeof VOICE_SCENES;

type MountParams = {
  readonly id: SceneId;
};

const mount = ({ id }: MountParams): void => {
  const Scene = VOICE_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const EXPECTED: ReadonlyArray<readonly [SceneId, string]> = [
  ['voice-idle', 'Sessions'],
  ['voice-listening', 'apri la sessione del'],
  ['voice-listening-glyphs', 'apri la sessione di payments-api'],
  ['voice-understood', 'Run pnpm test in ledger-core'],
  ['voice-clarify', 'Which webhook session?'],
  ['voice-confirm', 'Press Enter. Esc cancels.'],
  ['voice-running', 'Step 2 of 2'],
  ['voice-done', "2 steps done · Merge can't be undone"],
  ['voice-undone', 'Session restored · The merge stays'],
  ['voice-failed', 'Checks are still running on payments-api#318.'],
  ['voice-history', '“archive the finished notify-relay sessions”'],
  ['voice-blocked', NAMES.openSystemSettings],
  ['voice-downloading', 'The speech model is downloading. Typing works now.'],
  ['voice-language', 'Auto · Italian'],
  ['voice-typed', '1 step done'],
  ['voice-topics', 'Talked about: '],
  ['voice-topics-light', 'Talked about: '],
  ['voice-confirm-light', 'Press Enter. Esc cancels.'],
];

describe('the Voice control scenes', () => {
  it('registers one scene per state of the page', () => {
    expect(Object.keys(VOICE_SCENES).sort()).toEqual(EXPECTED.map(([id]) => id).sort());
  });

  it.each(EXPECTED)('draws %s inside the page frame', async (id, text) => {
    mount({ id });

    const matches = await screen.findAllByText(text, { exact: false }, WAIT);
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.getAllByRole('heading', { name: NAMES.voiceControl }).length).toBeGreaterThan(0);
  });
});
