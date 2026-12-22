// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DICTATION_TARGETS } from '../../../../../../shared/dictation/dictationTargets';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { VOICE_DICTATE_SCENES } from './voiceDictate';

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

describe('the dictation scene', () => {
  it('registers the voice-dictate scene', () => {
    expect(Object.keys(VOICE_DICTATE_SCENES)).toEqual(['voice-dictate']);
  });

  it('draws the dictating pill with the target name over the board', async () => {
    const Scene = VOICE_DICTATE_SCENES['voice-dictate'];
    render(<Scene />);

    const pill = await screen.findByLabelText(/^Dictating into /u, undefined, WAIT);
    expect(pill.textContent).toContain(`Dictating · ${DICTATION_TARGETS.askSession}`);
    expect(pill.textContent).toContain('aggiungi un test per payments-api');
  });
});
