// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { VOICE_FIDO_READS_SCENES } from './fidoReads';

const WAIT = { timeout: 15_000 };
const TITLE = 'Fido can read your meetings';

const SAYS: ReadonlyArray<readonly [keyof typeof VOICE_FIDO_READS_SCENES, string | RegExp]> = [
  ['fido-reads-off-long', /^Read by .*Copilot/],
  ['fido-reads-card', /^Read by .*Copilot/],
  ['fido-reads-no-provider', /^No connected provider can read a meeting/],
  ['fido-reads-failed', /^Couldn't read this setting/],
  ['fido-reads-answer', 'Read the decisions of one report'],
  ['fido-reads-on-after-step', 'It is on. Ask again about the meeting.'],
  ['fido-reads-refused', /^No provider you allow can read/],
  ['fido-reads-answer-long', 'Read 3 passages of one transcript'],
  ['fido-reads-slack-off', 'I need your yes to read your Slack threads.'],
  ['fido-reads-slack-answer', 'Read one Slack thread'],
  ['fido-reads-slack-not-found', /^I didn't find it in the public channels/],
];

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

const theSwitch = () => screen.findByRole<HTMLButtonElement>('switch', { name: TITLE }, WAIT);

describe('the scenes of what Fido reads', () => {
  it.each(SAYS)('%s says its line', async (id, words) => {
    const Scene = VOICE_FIDO_READS_SCENES[id];
    render(<Scene />);
    await screen.findByText(words, undefined, WAIT);
  });

  it('turns on with the real switch', async () => {
    const Scene = VOICE_FIDO_READS_SCENES['fido-reads-off'];
    render(<Scene />);
    await waitFor(async () => expect((await theSwitch()).disabled).toBe(false), WAIT);

    fireEvent.click(await theSwitch());

    await waitFor(async () =>
      expect((await theSwitch()).getAttribute('aria-checked')).toBe('true'),
    );
  });

  it('waits with the switch closed while the setting is read', async () => {
    const Scene = VOICE_FIDO_READS_SCENES['fido-reads-slow'];
    render(<Scene />);

    expect((await theSwitch()).disabled).toBe(true);
  });

  it('asks about the new provider by name', async () => {
    const Scene = VOICE_FIDO_READS_SCENES['fido-reads-new-provider'];
    render(<Scene />);

    await screen.findByRole('button', { name: 'Allow Copilot' }, WAIT);
  });

  it('dates the two meetings with one name and not the third', async () => {
    const Scene = VOICE_FIDO_READS_SCENES['fido-reads-same-name'];
    render(<Scene />);

    expect(await screen.findAllByText(/, \d{2}:\d{2}/, undefined, WAIT)).toHaveLength(2);
  });

  it('offers the report and makes none', async () => {
    const Scene = VOICE_FIDO_READS_SCENES['fido-reads-no-report'];
    render(<Scene />);

    await screen.findByRole('button', { name: /^Create report/ }, WAIT);
  });
});
