// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { StartRepliesChip } from './StartRepliesChip';
import { StartSettingsRow } from './StartSettingsRow';

const DOOR = 'Defaults live in Workflows, Every run';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const studioOf = () => useAppStore.getState().appStudio;

describe('the doors from the start form to the run defaults', () => {
  it('opens the run defaults of the workspace from the Replies chip', () => {
    render(<StartRepliesChip value="Ask me" isDisabled={false} />);

    fireEvent.click(screen.getByRole('button', { name: /^Replies: Ask me/ }));

    expect(studioOf()).toMatchObject({
      kind: 'settings',
      focus: { scope: 'workspace', section: 'general' },
    });
  });

  it('opens nothing from a Replies chip that is disabled', () => {
    render(<StartRepliesChip value="Ask me" isDisabled />);

    fireEvent.click(screen.getByRole('button', { name: /^Replies: Ask me/ }));

    expect(studioOf()).toBeNull();
  });

  it('opens the same run defaults from the one door under Change', () => {
    render(
      <StartSettingsRow
        items={[
          {
            key: 'asks',
            node: <span>asks chip</span>,
            isChanged: false,
            words: { lead: 'Stops', value: 'after the plan' },
          },
        ]}
      />,
    );
    expect(screen.queryByRole('button', { name: DOOR })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    fireEvent.click(screen.getByRole('button', { name: DOOR }));

    expect(studioOf()).toMatchObject({
      kind: 'settings',
      focus: { scope: 'workspace', section: 'general' },
    });
  });
});
