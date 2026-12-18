// @vitest-environment happy-dom

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { AppVoiceSection } from './AppVoiceSection';

const stored = new Map<string, string>();
const reportError = vi.fn(async () => undefined);
let isDiskFull = false;

beforeEach(() => {
  vi.clearAllMocks();
  stored.clear();
  isDiskFull = false;
  useAppStore.setState({
    voiceLanguage: { choice: 'auto', detected: 'it' },
    saveSetting: async (key: string, value: string) => {
      if (isDiskFull) {
        throw new Error('disk full');
      }
      stored.set(key, value);
    },
    loadSetting: async (key: string) => stored.get(key) ?? null,
    reportError,
  });
});

afterEach(cleanup);

const menu = () => screen.getByRole('combobox', { name: NAMES.speechLanguage });

describe('the speech language in Settings', () => {
  it('reads Auto by default and names the last language it heard', async () => {
    const user = userEvent.setup();
    render(<AppVoiceSection />);

    expect(menu().textContent).toContain('Auto');
    await user.click(menu());
    await screen.findByText('Last heard Italian');
  });

  it('saves a pick and keeps it after a restart', async () => {
    const user = userEvent.setup();
    render(<AppVoiceSection />);

    await user.click(menu());
    await user.click(await screen.findByRole('option', { name: /German/ }));

    await waitFor(() => expect(useAppStore.getState().voiceLanguage.choice).toBe('de'));
    useAppStore.setState({ voiceLanguage: { choice: 'auto', detected: null } });
    expect(await useAppStore.getState().loadVoiceLanguage()).toBe(true);
    expect(useAppStore.getState().voiceLanguage.choice).toBe('de');
  });

  it('goes back to Auto from the reset button', async () => {
    const user = userEvent.setup();
    useAppStore.setState({ voiceLanguage: { choice: 'de', detected: null } });
    render(<AppVoiceSection />);

    await user.click(
      screen.getByRole('button', { name: `Reset ${NAMES.speechLanguage} to default` }),
    );

    await waitFor(() => expect(useAppStore.getState().voiceLanguage.choice).toBe('auto'));
  });

  it('keeps the old language and shows the error when saving fails, and a second pick saves', async () => {
    const user = userEvent.setup();
    useAppStore.setState({ voiceLanguage: { choice: 'it', detected: null } });
    isDiskFull = true;
    render(<AppVoiceSection />);

    await user.click(menu());
    await user.click(await screen.findByRole('option', { name: /German/ }));

    await waitFor(() => expect(reportError).toHaveBeenCalled());
    expect(useAppStore.getState().voiceLanguage.choice).toBe('it');

    isDiskFull = false;
    await user.click(menu());
    await user.click(await screen.findByRole('option', { name: /German/ }));
    await waitFor(() => expect(useAppStore.getState().voiceLanguage.choice).toBe('de'));
  });
});
