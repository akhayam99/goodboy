// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { NAMES } from '../../../../../shared/utils/names';
import { AppVoiceSection } from '.';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  store.setState({ voiceLanguage: { choice: 'auto', detected: 'it', settled: null, spoken: [] } });
});

afterEach(cleanup);

const menu = () => screen.getByRole('combobox', { name: NAMES.speechLanguage });

const pickGerman = async (): Promise<void> => {
  const user = userEvent.setup();
  await user.click(menu());
  await user.click(await screen.findByRole('option', { name: /German/ }));
};

describe('the speech language in Settings', () => {
  it('reads Auto by default and names the last language it heard', async () => {
    const user = userEvent.setup();
    render(<AppVoiceSection />);

    expect(menu().textContent).toContain('Auto');
    await user.click(menu());
    await screen.findByText('Last heard Italian');
  });

  it('saves a pick and keeps it after a restart', async () => {
    render(<AppVoiceSection />);

    await pickGerman();

    await waitFor(() => expect(store.getState().voiceLanguage.choice).toBe('de'));
    store.setState({
      voiceLanguage: { choice: 'auto', detected: null, settled: null, spoken: [] },
      settings: {},
    });
    expect(await store.getState().loadVoiceLanguage()).toBe(true);
    expect(store.getState().voiceLanguage.choice).toBe('de');
  });

  it('goes back to Auto from the reset button', async () => {
    const user = userEvent.setup();
    store.setState({ voiceLanguage: { choice: 'de', detected: null, settled: null, spoken: [] } });
    render(<AppVoiceSection />);

    await user.click(
      screen.getByRole('button', { name: `Reset ${NAMES.speechLanguage} to default` }),
    );

    await waitFor(() => expect(store.getState().voiceLanguage.choice).toBe('auto'));
  });

  it('keeps the old language and shows the error when saving fails, and a second pick saves', async () => {
    store.setState({ voiceLanguage: { choice: 'it', detected: null, settled: null, spoken: [] } });
    injectDbFault({ match: /INSERT INTO settings/ });
    render(<AppVoiceSection />);

    await pickGerman();

    await waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't save the speech language",
      ),
    );
    expect(store.getState().voiceLanguage.choice).toBe('it');

    await pickGerman();
    await waitFor(() => expect(store.getState().voiceLanguage.choice).toBe('de'));
  });
});
